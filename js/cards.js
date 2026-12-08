(function (F) {
    'use strict';
    const { STORAGE_KEYS, state, salvarBancoLocal, obterMetaMensal, triggerRefresh, enviarPostServidor, normalizarTextoSimples, formatarMoedaBR, escapeHtml, escapeJsAttr, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — CARTÕES, CICLOS DE FECHAMENTO, PARCELAS E SIMULADOR RÁPIDO
// ============================================================================


let _abrirModalRegistroHook = null;
let _executarSimuladorHook = null;

function registerCardsHooks({ abrirModalRegistro, executarSimuladorCompleto }) {
    _abrirModalRegistroHook = abrirModalRegistro;
    _executarSimuladorHook = executarSimuladorCompleto;
}

function obterIdentidadeVisualBanco(nomeCartao, isDeb) {
    const n = normalizarTextoSimples(nomeCartao);
    if (n.includes('nubank') || n.includes('roxinho')) {
        return { corBg: 'from-[#5A2D82] to-[#3B1B58]', badgeBg: 'bg-[#706194]', accent: '#a855f7', sigla: 'NU', icone: 'fa-credit-card' };
    }
    if (n.includes('itau') || n.includes('inter') || n.includes('laranja')) {
        return { corBg: 'from-[#D96234] to-[#8C3718]', badgeBg: 'bg-[#D96234]', accent: '#D96234', sigla: n.includes('inter') ? 'IN' : 'IT', icone: 'fa-building-columns' };
    }
    if (n.includes('c6') || n.includes('carbon') || n.includes('black') || n.includes('xp') || n.includes('btg')) {
        return { corBg: 'from-[#2A2A2A] to-[#141414]', badgeBg: 'bg-[#1E1E1E]', accent: '#D96234', sigla: n.includes('c6') ? 'C6' : 'VIP', icone: 'fa-gem' };
    }
    if (n.includes('santander') || n.includes('bradesco')) {
        return { corBg: 'from-[#991B1B] to-[#450A0A]', badgeBg: 'bg-red-700', accent: '#ef4444', sigla: n.includes('santander') ? 'ST' : 'BR', icone: 'fa-credit-card' };
    }
    if (n.includes('brasil') || n.includes('bb') || n.includes('caixa') || n.includes('cef')) {
        return { corBg: 'from-[#1E3A8A] to-[#172554]', badgeBg: 'bg-[#40628D]', accent: '#3b82f6', sigla: n.includes('caixa') ? 'CX' : 'BB', icone: 'fa-landmark' };
    }
    if (n.includes('picpay') || n.includes('sicredi') || n.includes('sicoob') || n.includes('stone') || n.includes('next')) {
        return { corBg: 'from-[#333F2F] to-[#1A2218]', badgeBg: 'bg-[#333F2F]', accent: '#10b981', sigla: 'BK', icone: 'fa-wallet' };
    }
    return isDeb
        ? { corBg: 'from-[#333F2F] to-[#1F271D]', badgeBg: 'bg-[#333F2F]', accent: '#10b981', sigla: 'DB', icone: 'fa-building-columns' }
        : { corBg: 'from-[#40628D] to-[#233854]', badgeBg: 'bg-[#40628D]', accent: '#40628D', sigla: 'CR', icone: 'fa-credit-card' };
}

function extrairInfoParcelaCompromisso(comp, mesZeroIdx = new Date().getMonth(), anoAlvo = new Date().getFullYear()) {
    if (!comp) return { ehParcelado: false };
    const freqStr = String(comp.frequencia || '');
    const descStr = String(comp.desc || '');
    const combinado = freqStr + ' ' + descStr;

    let pInicial = Number(comp.parcela_atual) || 0;
    let pTotal = Number(comp.total_parcelas) || 0;
    let mesRef = Number(comp.mes_ref) || 0;
    let anoRef = Number(comp.ano_ref) || 0;
    let cartaoVinc = String(comp.cartao || '');

    const mParc = combinado.match(/Parcelado\s*(\d{1,2})\/(\d{1,2})/i) || combinado.match(/\b(\d{1,2})\/(\d{1,2})\b/);
    if (mParc && (/parcela/i.test(combinado) || Boolean(comp.parcelado))) {
        if (!pInicial) pInicial = parseInt(mParc[1], 10);
        if (!pTotal) pTotal = parseInt(mParc[2], 10);
    }

    if (pTotal <= 1) return { ehParcelado: false };
    if (pInicial < 1) pInicial = 1;
    if (pInicial > pTotal) pInicial = pTotal;

    const mRefMatch = freqStr.match(/\((\d{1,2})\/(\d{4})\)/);
    const hoje = new Date();
    if (mRefMatch) {
        mesRef = parseInt(mRefMatch[1], 10);
        anoRef = parseInt(mRefMatch[2], 10);
    } else {
        if (!mesRef) mesRef = hoje.getMonth() + 1;
        if (!anoRef) anoRef = hoje.getFullYear();
    }

    if (!cartaoVinc) {
        const partes = freqStr.split('•');
        if (partes.length > 1) cartaoVinc = partes[partes.length - 1].trim();
        else cartaoVinc = 'Cartão de Crédito';
    }

    const offsetVisual = (anoAlvo - anoRef) * 12 + ((mesZeroIdx + 1) - mesRef);
    const parcelaNoMes = pInicial + offsetVisual;
    const ativaNoMes = parcelaNoMes >= 1 && parcelaNoMes <= pTotal;

    const offsetHoje = (hoje.getFullYear() - anoRef) * 12 + ((hoje.getMonth() + 1) - mesRef);
    const parcelaMesCorrente = pInicial + offsetHoje;
    const parcelasRestantesTotal = parcelaMesCorrente <= pTotal ? Math.max(0, pTotal - Math.max(1, parcelaMesCorrente) + 1) : 0;
    const parcelasFuturasAlemDoMes = parcelaMesCorrente <= pTotal ? Math.max(0, pTotal - Math.max(1, parcelaMesCorrente)) : 0;

    const valParcela = Number(comp.valor) || 0;
    return {
        ehParcelado: true,
        parcelaInicial: pInicial,
        totalParcelas: pTotal,
        mesRef,
        anoRef,
        parcelaNoMes,
        ativaNoMes,
        parcelaMesCorrente,
        parcelasRestantesTotal,
        parcelasFuturasAlemDoMes,
        valorParcela: valParcela,
        valorRetidoTotal: parcelasRestantesTotal * valParcela,
        valorRetidoFuturo: parcelasFuturasAlemDoMes * valParcela,
        cartaoVinculado: cartaoVinc
    };
}

function extrairCicloFechamentoCartaoFront(strFechamento, dataReferencia) {
    const hoje = dataReferencia || new Date();
    const txt = normalizarTextoSimples(strFechamento || '');
    let diaFech = null;
    let diaVenc = null;
    let ehEstimado = false;

    const mFech = txt.match(/fech[a-z]*\s*(?:dia\s*)?~?(\d{1,2})/i);
    const mVenc = txt.match(/venc[a-z]*\s*(?:dia\s*)?(\d{1,2})/i);
    if (mFech) diaFech = parseInt(mFech[1], 10);
    if (mVenc) diaVenc = parseInt(mVenc[1], 10);
    if (txt.includes('~')) ehEstimado = true;

    if (!diaFech && !diaVenc) {
        const mBarra = txt.match(/(\d{1,2})\s*[\/\-]\s*(\d{1,2})/);
        if (mBarra) {
            diaFech = parseInt(mBarra[1], 10);
            diaVenc = parseInt(mBarra[2], 10);
        } else {
            const mNum = txt.match(/(\d{1,2})/);
            if (mNum) {
                if (txt.includes('venc')) diaVenc = parseInt(mNum[1], 10);
                else diaFech = parseInt(mNum[1], 10);
            }
        }
    }

    if (diaFech && (diaFech < 1 || diaFech > 31)) diaFech = 10;
    if (diaVenc && (diaVenc < 1 || diaVenc > 31)) diaVenc = 17;

    if (!diaFech && diaVenc) {
        diaFech = ((diaVenc - 7 - 1 + 30) % 30) + 1;
        ehEstimado = true;
    }
    if (!diaFech) diaFech = 10;
    if (!diaVenc) diaVenc = ((diaFech + 7 - 1) % 30) + 1;

    const ano = hoje.getFullYear();
    const mes = hoje.getMonth();
    const diaHoje = hoje.getDate();

    let inicioCicloAberto, fimCicloAberto, inicioCicloFechado, fimCicloFechado;
    const faturaMesAtualJaFechou = diaHoje >= diaFech;

    const criarDataSegura = (a, m, d, h = 0, mi = 0, s = 0) => {
        const ult = new Date(a, m + 1, 0).getDate();
        return new Date(a, m, Math.max(1, Math.min(ult, d)), h, mi, s);
    };

    if (faturaMesAtualJaFechou) {
        inicioCicloAberto = criarDataSegura(ano, mes, diaFech, 0, 0, 0);
        fimCicloAberto = criarDataSegura(ano, mes + 1, diaFech, 0, 0, 0);
        fimCicloAberto.setMilliseconds(-1);
        inicioCicloFechado = criarDataSegura(ano, mes - 1, diaFech, 0, 0, 0);
        fimCicloFechado = criarDataSegura(ano, mes, diaFech, 0, 0, 0);
        fimCicloFechado.setMilliseconds(-1);
    } else {
        inicioCicloAberto = criarDataSegura(ano, mes - 1, diaFech, 0, 0, 0);
        fimCicloAberto = criarDataSegura(ano, mes, diaFech, 0, 0, 0);
        fimCicloAberto.setMilliseconds(-1);
        inicioCicloFechado = criarDataSegura(ano, mes - 2, diaFech, 0, 0, 0);
        fimCicloFechado = criarDataSegura(ano, mes - 1, diaFech, 0, 0, 0);
        fimCicloFechado.setMilliseconds(-1);
    }

    const fmtCurta = (d) => String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0');
    const labelResumo = 'Fecha ' + (ehEstimado ? '~' : '') + 'Dia ' + String(diaFech).padStart(2, '0') + ' • Vence Dia ' + String(diaVenc).padStart(2, '0');

    return {
        diaFechamento: diaFech,
        diaVencimento: diaVenc,
        ehFechamentoEstimado: ehEstimado,
        faturaMesAtualJaFechou,
        inicioCicloAberto,
        fimCicloAberto,
        inicioCicloFechado,
        fimCicloFechado,
        labelCicloAberto: fmtCurta(inicioCicloAberto) + ' a ' + fmtCurta(fimCicloAberto),
        labelResumo
    };
}

function parseDataCompletaBRFront(strData) {
    const p = String(strData || '').trim().split('/');
    if (p.length === 3) {
        const d = parseInt(p[0], 10);
        const m = parseInt(p[1], 10) - 1;
        let y = parseInt(p[2], 10);
        if (y < 100) y += 2000;
        const dt = new Date(y, m, d, 12, 0, 0);
        if (!isNaN(dt.getTime())) return dt;
    }
    return null;
}

function calcularMovimentacaoDetalhadaCartoes() {
    const hoje = new Date();
    const mesAtual = String(hoje.getMonth() + 1).padStart(2, '0');
    const anoAtual = String(hoje.getFullYear());

    const gastosPorIndice = state.contasCartoes.map(() => 0);
    const faturaFechadaPorIndice = state.contasCartoes.map(() => 0);
    const pagamentosFaturaPorIndice = state.contasCartoes.map(() => 0);
    const entradasPorIndice = state.contasCartoes.map(() => 0);
    const retidoFuturoPorIndice = state.contasCartoes.map(() => 0);
    const parcelasListaPorIndice = state.contasCartoes.map(() => []);
    const ciclosPorIndice = state.contasCartoes.map(c => extrairCicloFechamentoCartaoFront(c.fechamento, hoje));

    let idxPrimeiroCred = -1;
    let idxPrimeiroDeb = -1;

    state.contasCartoes.forEach((c, idx) => {
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        if (isDeb && idxPrimeiroDeb === -1) idxPrimeiroDeb = idx;
        if (!isDeb && idxPrimeiroCred === -1) idxPrimeiroCred = idx;
    });

    const encontrarCartaoMatch = (textoBusca, prefereDebito, prefereCredito) => {
        let idxMatch = -1;
        state.contasCartoes.forEach((c, idx) => {
            if (idxMatch !== -1) return;
            const nomeNorm = normalizarTextoSimples(c.nome_conta);
            if (!nomeNorm) return;
            const tokens = nomeNorm
                .split(/\s+/)
                .filter(tk => tk.length >= 2 && !['cartao', 'de', 'do', 'da', 'banco', 'conta', 'credito', 'debito', 'principal'].includes(tk));
            const bateuNome = textoBusca.includes(nomeNorm) || tokens.some(tk => textoBusca.includes(tk));
            if (bateuNome) {
                const isCardDeb = normalizarTextoSimples(c.tipo).includes('debito');
                if ((prefereDebito && isCardDeb) || (prefereCredito && !isCardDeb) || (!prefereDebito && !prefereCredito)) {
                    idxMatch = idx;
                }
            }
        });
        return idxMatch;
    };

    (state.transacoes || []).forEach(t => {
        const val = Number(t.valor) || 0;
        if (val <= 0) return;
        const partes = String(t.data || '').split('/');
        const ehMesCorrente = partes.length !== 3 || (partes[1].padStart(2, '0') === mesAtual && partes[2] === anoAtual);
        const dtTx = parseDataCompletaBRFront(t.data);

        const metNorm = normalizarTextoSimples(t.pagamento || '');
        const descNorm = normalizarTextoSimples(t.descricao || '');
        const textoBusca = metNorm + ' ' + descNorm;

        if (t.tipo === 'Receita') {
            if (!ehMesCorrente) return;
            let idxDeb = encontrarCartaoMatch(textoBusca, true, false);
            if (idxDeb === -1 && idxPrimeiroDeb !== -1) idxDeb = idxPrimeiroDeb;
            if (idxDeb !== -1) entradasPorIndice[idxDeb] += val;
            return;
        }

        const ehPagamentoFatura =
            ((descNorm.includes('fatura') || descNorm.includes('adiantamento')) && (metNorm.includes('boleto') || metNorm.includes('pagamento') || metNorm.includes('pix') || metNorm.includes('conta') || descNorm.includes('pgto'))) ||
            (descNorm.includes('pgto') && (descNorm.includes('cartao') || descNorm.includes('credito')));

        if (ehPagamentoFatura) {
            if (ehMesCorrente && idxPrimeiroDeb !== -1) gastosPorIndice[idxPrimeiroDeb] += val;
            let idxCredPgto = encontrarCartaoMatch(textoBusca, false, true);
            if (idxCredPgto === -1 && idxPrimeiroCred !== -1) idxCredPgto = idxPrimeiroCred;
            if (idxCredPgto !== -1) {
                const cicloP = ciclosPorIndice[idxCredPgto];
                if (!dtTx || dtTx >= cicloP.inicioCicloFechado) {
                    pagamentosFaturaPorIndice[idxCredPgto] += val;
                }
            }
            return;
        }

        const ehDebitoTx = metNorm.includes('debito') || metNorm.includes('pix') || metNorm.includes('conta') || metNorm.includes('boleto') || metNorm.includes('dinheiro');
        const ehCreditoTx = !ehDebitoTx && (metNorm.includes('cartao') || metNorm.includes('credito'));

        let idxMatch = encontrarCartaoMatch(textoBusca, ehDebitoTx, ehCreditoTx);
        if (idxMatch === -1) {
            if (ehCreditoTx && idxPrimeiroCred !== -1) idxMatch = idxPrimeiroCred;
            else if (ehDebitoTx && idxPrimeiroDeb !== -1) idxMatch = idxPrimeiroDeb;
        }

        if (idxMatch !== -1) {
            const isCardDeb = normalizarTextoSimples(state.contasCartoes[idxMatch].tipo).includes('debito');
            if (isCardDeb) {
                if (ehMesCorrente) gastosPorIndice[idxMatch] += val;
            } else if (ehCreditoTx) {
                const ciclo = ciclosPorIndice[idxMatch];
                if (dtTx) {
                    if (dtTx >= ciclo.inicioCicloAberto && dtTx <= ciclo.fimCicloAberto) {
                        gastosPorIndice[idxMatch] += val;
                    } else if (dtTx >= ciclo.inicioCicloFechado && dtTx <= ciclo.fimCicloFechado) {
                        faturaFechadaPorIndice[idxMatch] += val;
                    }
                } else if (ehMesCorrente) {
                    gastosPorIndice[idxMatch] += val;
                }
            }
        }
    });

    (state.compromissos || []).forEach(comp => {
        const info = extrairInfoParcelaCompromisso(comp, hoje.getMonth(), hoje.getFullYear());
        if (!info.ehParcelado || info.parcelasRestantesTotal <= 0) return;

        const buscaCard = normalizarTextoSimples((info.cartaoVinculado || '') + ' ' + (comp.desc || '') + ' ' + (comp.frequencia || ''));
        let idxCard = encontrarCartaoMatch(buscaCard, false, true);
        if (idxCard === -1 && idxPrimeiroCred !== -1) idxCard = idxPrimeiroCred;

        if (idxCard !== -1) {
            const ciclo = ciclosPorIndice[idxCard];
            const descLimpa = normalizarTextoSimples(String(comp.desc || '').replace(/\(\d+\/\d+\)/g, '').trim());
            const jaLancadaNoCicloAberto = (state.transacoes || []).some(tx => {
                if (tx.tipo !== 'Despesa') return false;
                const dNorm = normalizarTextoSimples(tx.descricao || '');
                if (!descLimpa || !dNorm.includes(descLimpa)) return false;
                const dt = parseDataCompletaBRFront(tx.data);
                if (!dt) return true;
                return dt >= ciclo.inicioCicloAberto && dt <= ciclo.fimCicloAberto;
            });

            const retidoExtra = jaLancadaNoCicloAberto ? info.valorRetidoFuturo : info.valorRetidoTotal;
            retidoFuturoPorIndice[idxCard] += retidoExtra;
            parcelasListaPorIndice[idxCard].push({
                desc: String(comp.desc || '').replace(/\(\d+\/\d+\)/g, '').trim(),
                parcelaAtual: Math.max(1, info.parcelaMesCorrente),
                totalParcelas: info.totalParcelas,
                valorParcela: info.valorParcela,
                valorRetido: info.valorRetidoTotal
            });
        }
    });

    return state.contasCartoes.map((c, idx) => {
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        const gastoLocal = gastosPorIndice[idx] || 0;
        const gastoServidor = Number(c.gasto_mes) || 0;
        const temTxLocal = (state.transacoes || []).length > 0;
        const gastoMesBruto = temTxLocal ? gastoLocal : (gastoLocal > 0 ? gastoLocal : gastoServidor);
        const faturaFechadaBruta = !isDeb ? (faturaFechadaPorIndice[idx] || Number(c.fatura_fechada) || 0) : 0;
        const pgtoFatura = !isDeb ? (pagamentosFaturaPorIndice[idx] || Number(c.pagamentos_fatura) || 0) : 0;

        // Pagamento quita primeiro a fatura fechada; excedente abate da fatura aberta
        const faturaFechadaPendente = !isDeb ? Math.max(0, Number((faturaFechadaBruta - pgtoFatura).toFixed(2))) : 0;
        const excedentePgto = !isDeb ? Math.max(0, pgtoFatura - faturaFechadaBruta) : 0;
        const gastoMes = !isDeb ? Math.max(0, Number((gastoMesBruto - excedentePgto).toFixed(2))) : gastoMesBruto;

        const entradasConta = isDeb ? (entradasPorIndice[idx] || 0) : 0;
        const retidoParcelas = !isDeb ? (retidoFuturoPorIndice[idx] || 0) : 0;
        const ajusteCalibragem = Number(c.ajuste_calibragem) || 0;

        // Cheque Especial (apenas contas Débito / Conta Corrente)
        const limBaseCard = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
        const chequeLimite = isDeb ? Math.max(0, Number(c.cheque_especial) || 0) : 0;
        const saldoDebCalc = isDeb ? Number((limBaseCard + entradasConta - gastoMes + ajusteCalibragem).toFixed(2)) : 0;
        const deficitDeb = isDeb && saldoDebCalc < 0 ? Math.abs(saldoDebCalc) : 0;
        const chequeUsado = isDeb && chequeLimite > 0 ? Number(Math.min(chequeLimite, deficitDeb).toFixed(2)) : 0;
        const chequeDisponivel = isDeb ? Math.max(0, Number((chequeLimite - chequeUsado).toFixed(2))) : 0;
        const chequeEstourado = isDeb && chequeLimite > 0 ? Math.max(0, Number((deficitDeb - chequeLimite).toFixed(2))) : 0;
        const emChequeEspecial = isDeb && saldoDebCalc < 0 && chequeLimite > 0;

        return {
            gastoMes,
            faturaFechada: faturaFechadaBruta,
            faturaFechadaPendente,
            pagamentosFatura: pgtoFatura,
            ajusteCalibragem,
            cicloInfo: ciclosPorIndice[idx],
            entradasConta,
            retidoParcelas,
            totalComprometidoCredito: gastoMes + faturaFechadaPendente + retidoParcelas,
            parcelasAtivas: parcelasListaPorIndice[idx] || [],
            chequeLimite,
            chequeUsado,
            chequeDisponivel,
            chequeEstourado,
            emChequeEspecial
        };
    });
}

function calcularGastosIndividuaisCartoesNoMes() {
    return calcularMovimentacaoDetalhadaCartoes().map(m => m.gastoMes);
}

let _ultimoAlertaChequeHash = '';

function atualizarBannerChequeEspecialHome(contasEmCheque) {
    const banner = document.getElementById('bannerChequeEspecial');
    const texto = document.getElementById('textoChequeEspecial');
    if (!banner || !texto) return;

    if (!contasEmCheque || contasEmCheque.length === 0) {
        banner.classList.add('hidden');
        _ultimoAlertaChequeHash = '';
        return;
    }

    const resumos = contasEmCheque.map(item => {
        if (item.chequeEstourado > 0) {
            return `${item.nome}: ESTOURADO em +R$ ${formatarMoedaBR(item.chequeEstourado)} (usou todo o limite de R$ ${formatarMoedaBR(item.chequeLimite)})`;
        }
        return `${item.nome}: puxou R$ ${formatarMoedaBR(item.chequeUsado)} do Cheque Especial (restam R$ ${formatarMoedaBR(item.chequeDisponivel)} de R$ ${formatarMoedaBR(item.chequeLimite)})`;
    });

    texto.innerText = resumos.join(' • ');
    banner.classList.remove('hidden');

    const novoHash = contasEmCheque.map(i => `${i.nome}:${i.chequeUsado}:${i.chequeEstourado}`).join('|');
    if (novoHash !== _ultimoAlertaChequeHash) {
        _ultimoAlertaChequeHash = novoHash;
        const primeiro = contasEmCheque[0];
        if (primeiro.chequeEstourado > 0) {
            mostrarToast(`🆘 Cheque Especial ESTOURADO em ${primeiro.nome}!`, 'err');
        } else {
            mostrarToast(`🚨 Cheque Especial acionado em ${primeiro.nome}: R$ ${formatarMoedaBR(primeiro.chequeUsado)} usados.`, 'warn');
        }
    }
}

function renderCartoes(gastoTransacoes = 0, gastoDebitoPix = 0, totalEntradas = 0) {
    const painel = document.getElementById('cartoesPainelConsolidado');
    const grid = document.getElementById('cartoesGrid');
    const contadorEl = document.getElementById('cartoesContadorLabel');
    const selectSim = document.getElementById('simSelectCartao');
    const selectSimFull = document.getElementById('simFullCartao');
    const selectCalCard = document.getElementById('calcCartaoParcela');
    if (!painel || !grid) return;

    const movPorCartao = calcularMovimentacaoDetalhadaCartoes();

    let limCredito = 0, gstCreditoMes = 0, fatFechPendTotal = 0, retidoParcelasTotal = 0, ajusteCredTotal = 0;
    let baseDebito = 0, entradasDebitoSinc = 0, gstDebito = 0, ajusteDebTotal = 0;
    let chequeLimiteTotal = 0, chequeUsadoTotal = 0, chequeEstouradoTotal = 0;
    const contasEmCheque = [];
    let qtdCred = 0, qtdDeb = 0;

    state.contasCartoes.forEach((c, idx) => {
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        const limBase = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
        const mov = movPorCartao[idx] || { gastoMes: 0, faturaFechadaPendente: 0, ajusteCalibragem: 0, entradasConta: 0, retidoParcelas: 0, totalComprometidoCredito: 0, parcelasAtivas: [], chequeLimite: 0, chequeUsado: 0, chequeDisponivel: 0, chequeEstourado: 0, emChequeEspecial: false };
        if (isDeb) {
            qtdDeb++;
            baseDebito += limBase;
            entradasDebitoSinc += mov.entradasConta;
            gstDebito += mov.gastoMes;
            ajusteDebTotal += mov.ajusteCalibragem || 0;
            chequeLimiteTotal += mov.chequeLimite || 0;
            chequeUsadoTotal += mov.chequeUsado || 0;
            chequeEstouradoTotal += mov.chequeEstourado || 0;
            if (mov.emChequeEspecial) {
                contasEmCheque.push({
                    nome: c.nome_conta,
                    chequeLimite: mov.chequeLimite,
                    chequeUsado: mov.chequeUsado,
                    chequeDisponivel: mov.chequeDisponivel,
                    chequeEstourado: mov.chequeEstourado
                });
            }
        } else {
            qtdCred++;
            limCredito += limBase;
            gstCreditoMes += mov.gastoMes;
            fatFechPendTotal += mov.faturaFechadaPendente || 0;
            retidoParcelasTotal += mov.retidoParcelas;
            ajusteCredTotal += mov.ajusteCalibragem || 0;
        }
    });

    atualizarBannerChequeEspecialHome(contasEmCheque);

    if (qtdCred === 0 && gastoTransacoes > gstCreditoMes) gstCreditoMes = gastoTransacoes;
    if (gastoDebitoPix > gstDebito) gstDebito = gastoDebitoPix;
    if (totalEntradas > entradasDebitoSinc) entradasDebitoSinc = totalEntradas;

    if (qtdCred === 0) {
        const hoje = new Date();
        (state.compromissos || []).forEach(comp => {
            const info = extrairInfoParcelaCompromisso(comp, hoje.getMonth(), hoje.getFullYear());
            if (info.ehParcelado && info.parcelasRestantesTotal > 0) {
                retidoParcelasTotal += info.valorRetidoFuturo;
            }
        });
    }

    const comprometidoTotalCredito = gstCreditoMes + fatFechPendTotal + retidoParcelasTotal;
    const totalBaseDebitoEEntradas = baseDebito + entradasDebitoSinc;
    const dispCredito = limCredito - comprometidoTotalCredito + ajusteCredTotal;
    const dispDebito = totalBaseDebitoEEntradas - gstDebito + ajusteDebTotal;
    const pctCred = limCredito > 0 ? Math.min(100, Math.max(0, ((limCredito - dispCredito) / limCredito) * 100)) : 0;

    if (contadorEl) {
        contadorEl.innerText = state.contasCartoes.length + (state.contasCartoes.length === 1 ? ' cartão cadastrado' : ' cartões cadastrados') + ' (' + qtdCred + ' Créd • ' + qtdDeb + ' Déb)';
    }

    if (selectSim) {
        const valorAtualSim = selectSim.value;
        let opts = '<option value="__geral__">Consolidado Geral (Todos os Cartões)</option>';
        state.contasCartoes.forEach((c, idx) => {
            const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
            opts += `<option value="${idx}">${isDeb ? '🏦 Débito (Sincronizado)' : '💳 Crédito'} — ${escapeHtml(c.nome_conta)}</option>`;
        });
        selectSim.innerHTML = opts;
        if (valorAtualSim && (valorAtualSim === '__geral__' || state.contasCartoes[Number(valorAtualSim)])) {
            selectSim.value = valorAtualSim;
        }
    }

    if (selectSimFull) {
        const valAtualFull = selectSimFull.value;
        let optsFull = '<option value="__geral_credito__">💳 Crédito Consolidado (Todos)</option><option value="__geral_debito__">🏦 Débito / Conta Consolidada</option>';
        state.contasCartoes.forEach((c, idx) => {
            const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
            optsFull += `<option value="${idx}">${isDeb ? '🏦 Débito/Conta' : '💳 Cartão Crédito'} — ${escapeHtml(c.nome_conta)}</option>`;
        });
        selectSimFull.innerHTML = optsFull;
        if (valAtualFull && (valAtualFull.startsWith('__') || state.contasCartoes[Number(valAtualFull)])) {
            selectSimFull.value = valAtualFull;
        }
    }

    if (selectCalCard) {
        const valCal = selectCalCard.value;
        let optsCal = '<option value="Cartão de Crédito">Cartão Principal</option>';
        state.contasCartoes.forEach(c => {
            if (!normalizarTextoSimples(c.tipo).includes('debito')) {
                optsCal += `<option value="${escapeHtml(c.nome_conta)}">${escapeHtml(c.nome_conta)}</option>`;
            }
        });
        selectCalCard.innerHTML = optsCal;
        if (valCal) selectCalCard.value = valCal;
    }

    const elTotalCred = document.getElementById('homeTotalCredito');
    if (elTotalCred) elTotalCred.innerText = 'R$ ' + formatarMoedaBR(gstCreditoMes);
    const elDispCred = document.getElementById('homeCreditoDisponivel');
    if (elDispCred) elDispCred.innerText = 'R$ ' + formatarMoedaBR(Math.max(0, dispCredito));
    const elLimTotalCred = document.getElementById('homeCreditoLimiteTotal');
    if (elLimTotalCred) elLimTotalCred.innerText = 'R$ ' + formatarMoedaBR(limCredito);
    const elPctCred = document.getElementById('homeCreditoPct');
    if (elPctCred) elPctCred.innerText = pctCred.toFixed(0) + '% usado' + (retidoParcelasTotal > 0 ? ' (c/ parcelas)' : '');
    const elBarCred = document.getElementById('homeCreditoBar');
    if (elBarCred) elBarCred.style.width = pctCred.toFixed(0) + '%';

    painel.innerHTML = `
        <div class="physical-credit-card rounded-3xl p-6 sm:p-8 text-white flex flex-col justify-between min-h-[260px]">
            <div class="flex items-start justify-between">
                <div>
                    <span class="text-[10px] font-mono uppercase tracking-widest text-white/70 block">CONSOLIDADO • ${qtdCred} CARTÕES DE CRÉDITO</span>
                    <h3 class="text-xl font-extrabold mt-1">Soma Total — Crédito & Parcelas</h3>
                </div>
                <div class="w-11 h-8 rounded-md chip-metallic"></div>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 my-4 pt-3 border-t border-white/15">
                <div class="bg-black/25 p-3 rounded-xl border border-white/10">
                    <span class="text-[9px] uppercase text-white/70 block">Fatura em Aberto</span>
                    <strong class="text-xs sm:text-sm font-mono text-[#D96234] block mt-0.5 maskable-value">R$ ${formatarMoedaBR(gstCreditoMes)}</strong>
                </div>
                <div class="bg-black/25 p-3 rounded-xl border border-white/10">
                    <span class="text-[9px] uppercase text-white/70 block">Parcelas Futuras</span>
                    <strong class="text-xs sm:text-sm font-mono text-amber-300 block mt-0.5 maskable-value">R$ ${formatarMoedaBR(retidoParcelasTotal)}</strong>
                </div>
                <div class="bg-black/25 p-3 rounded-xl border border-emerald-400/25">
                    <span class="text-[9px] uppercase text-emerald-300 block">Disponível p/ Usar</span>
                    <strong class="text-xs sm:text-sm font-mono ${dispCredito < 0 ? 'text-red-400' : 'text-emerald-400'} block mt-0.5 maskable-value">R$ ${formatarMoedaBR(dispCredito)}</strong>
                </div>
                <div class="bg-black/25 p-3 rounded-xl border border-white/10">
                    <span class="text-[9px] uppercase text-white/70 block">Limite Total</span>
                    <strong class="text-xs sm:text-sm font-mono text-white block mt-0.5 maskable-value">R$ ${formatarMoedaBR(limCredito)}</strong>
                </div>
            </div>
            <div class="space-y-1.5">
                <div class="flex justify-between text-[11px] font-mono text-white/80">
                    <span class="maskable-value">Comprometido Total (Fatura + Parcelas): R$ ${formatarMoedaBR(comprometidoTotalCredito)}</span>
                    <strong>${pctCred.toFixed(0)}% ocupado</strong>
                </div>
                <div class="w-full h-2 bg-black/30 rounded-full overflow-hidden">
                    <div class="${pctCred >= 100 ? 'bg-red-500' : pctCred >= 80 ? 'bg-[#D96234]' : 'bg-emerald-400'} h-full rounded-full transition-all" style="width: ${pctCred.toFixed(0)}%"></div>
                </div>
            </div>
        </div>

        <div class="physical-debit-card rounded-3xl p-6 sm:p-8 text-white flex flex-col justify-between min-h-[260px]">
            <div class="flex items-start justify-between">
                <div>
                    <span class="text-[10px] font-mono uppercase tracking-widest text-white/70 block">SINCRONIZADO COM ENTRADAS (+) E SAÍDAS (-) • ${qtdDeb} CONTAS</span>
                    <h3 class="text-xl font-extrabold mt-1">Soma Total — Débito & Conta</h3>
                </div>
                <i class="fa-solid fa-building-columns text-2xl text-white/80"></i>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 my-4 pt-3 border-t border-white/15">
                <div class="bg-black/25 p-3 rounded-xl border border-white/10">
                    <span class="text-[9px] uppercase text-white/70 block">Saldo Inicial</span>
                    <strong class="text-xs sm:text-sm font-mono text-white/90 block mt-0.5 maskable-value">R$ ${formatarMoedaBR(baseDebito)}</strong>
                </div>
                <div class="bg-black/25 p-3 rounded-xl border border-emerald-400/20">
                    <span class="text-[9px] uppercase text-emerald-300 block">+ Entradas Mês</span>
                    <strong class="text-xs sm:text-sm font-mono text-emerald-400 block mt-0.5 maskable-value">+R$ ${formatarMoedaBR(entradasDebitoSinc)}</strong>
                </div>
                <div class="bg-black/25 p-3 rounded-xl border border-white/10">
                    <span class="text-[9px] uppercase text-white/70 block">- Saídas Déb/PIX</span>
                    <strong class="text-xs sm:text-sm font-mono text-[#D96234] block mt-0.5 maskable-value">-R$ ${formatarMoedaBR(gstDebito)}</strong>
                </div>
                <div class="bg-black/25 p-3 rounded-xl border border-emerald-400/35">
                    <span class="text-[9px] uppercase text-emerald-300 font-bold block">= Saldo Atual</span>
                    <strong class="text-xs sm:text-sm font-mono ${dispDebito < 0 ? 'text-red-400' : 'text-emerald-400'} block mt-0.5 maskable-value">R$ ${formatarMoedaBR(dispDebito)}</strong>
                </div>
            </div>
            <div class="flex items-center justify-between text-[11px] font-mono text-white/80 pt-1 gap-2 flex-wrap">
                ${chequeUsadoTotal > 0
                    ? `<span class="text-red-300 font-bold">🚨 Cheque Especial ativo: R$ ${formatarMoedaBR(chequeUsadoTotal)} usados${chequeEstouradoTotal > 0 ? ' (ESTOURADO)' : ''}</span>`
                    : (chequeLimiteTotal > 0
                        ? `<span>🛡️ Cheque Especial configurado: R$ ${formatarMoedaBR(chequeLimiteTotal)} (proteção automática)</span>`
                        : `<span>Entradas aumentam (+) e saídas diminuem (-) automaticamente</span>`)}
                <span class="px-2.5 py-0.5 rounded-full ${chequeUsadoTotal > 0 ? 'bg-red-500/30 text-red-200 animate-pulse' : 'bg-white/10 text-emerald-300'} font-bold">${chequeUsadoTotal > 0 ? 'Cheque Especial' : 'Sincronizado'}</span>
            </div>
        </div>
    `;

    if (state.contasCartoes.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full bg-panel border rounded-3xl p-10 text-center space-y-3">
                <div class="w-14 h-14 rounded-2xl bg-[#40628D]/15 text-[#40628D] flex items-center justify-center mx-auto text-2xl">
                    <i class="fa-solid fa-credit-card"></i>
                </div>
                <p class="text-sm font-extrabold">Nenhum cartão individual cadastrado ainda</p>
                <p class="text-xs text-muted">Clique em <strong>"Novo Cartão / Conta"</strong> acima para adicionar seus cartões (Nubank, C6 Bank, Inter, Itaú, etc.).</p>
            </div>
        `;
        if (_executarSimuladorHook) _executarSimuladorHook();
        return;
    }

    const cardsHtml = [];
    state.contasCartoes.forEach((c, idx) => {
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        const limBase = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
        const mov = movPorCartao[idx] || { gastoMes: 0, entradasConta: 0, retidoParcelas: 0, totalComprometidoCredito: 0, parcelasAtivas: [], chequeLimite: 0, chequeUsado: 0, chequeDisponivel: 0, chequeEstourado: 0, emChequeEspecial: false };
        const gastoCard = mov.gastoMes;
        const entradasCard = mov.entradasConta;
        const retidoCard = mov.retidoParcelas;
        const fechPendCard = mov.faturaFechadaPendente || 0;
        const ajusteCard = mov.ajusteCalibragem || 0;
        const chequeLimCard = mov.chequeLimite || 0;
        const chequeUsadoCard = mov.chequeUsado || 0;
        const chequeDispCard = mov.chequeDisponivel || 0;
        const chequeEstourCard = mov.chequeEstourado || 0;
        const emChequeCard = Boolean(mov.emChequeEspecial);

        const tetoReferencia = isDeb ? (limBase + entradasCard) : limBase;
        const comprometidoCard = isDeb ? gastoCard : (gastoCard + fechPendCard + retidoCard);
        const disponivelCard = isDeb ? (limBase + entradasCard - gastoCard + ajusteCard) : (limBase - comprometidoCard + ajusteCard);
        const pctUso = tetoReferencia > 0 ? Math.max(0, Math.round(((tetoReferencia - disponivelCard) / tetoReferencia) * 100)) : 0;
        const pctBarra = Math.min(100, Math.max(0, pctUso));
        const excedeu = disponivelCard < 0;
        const critico = !excedeu && pctUso >= 80;

        const ident = obterIdentidadeVisualBanco(c.nome_conta, isDeb);
        const escNome = escapeJsAttr(c.nome_conta || 'Cartão');
        const cicloInfo = mov.cicloInfo || extrairCicloFechamentoCartaoFront(c.fechamento);
        const fechTexto = isDeb ? (c.fechamento || 'Conta Sincronizada') : cicloInfo.labelResumo;

        let statusBadgeHtml = isDeb
            ? '<span class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">🔄 Conta Sincronizada</span>'
            : '<span class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">🟢 Limite OK</span>';
        if (isDeb && chequeEstourCard > 0) {
            statusBadgeHtml = '<span class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-red-500/25 text-red-500 animate-pulse">🆘 Cheque Estourado</span>';
        } else if (isDeb && emChequeCard) {
            statusBadgeHtml = '<span class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-500 animate-pulse">🚨 Cheque Especial Ativo</span>';
        } else if (excedeu) {
            statusBadgeHtml = '<span class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-red-500/20 text-red-500 animate-pulse">🚨 ' + (isDeb ? 'Saldo Negativo' : 'Limite Excedido') + '</span>';
        } else if (critico) {
            statusBadgeHtml = '<span class="text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-full bg-[#D96234]/20 text-[#D96234]">⚠️ Atenção (' + pctUso + '%)</span>';
        }

        const corBarra = excedeu ? 'bg-red-500' : critico ? 'bg-[#D96234]' : 'bg-emerald-500';
        const pctChequeUso = chequeLimCard > 0 ? Math.min(100, Math.round((chequeUsadoCard / chequeLimCard) * 100)) : 0;

        const blocoChequeEspecialHtml = isDeb && chequeLimCard > 0 ? (emChequeCard ? `
            <div class="p-3 rounded-xl ${chequeEstourCard > 0 ? 'bg-red-500/15 border-red-500/50' : 'bg-[#D96234]/12 border-[#D96234]/45'} border space-y-1.5">
                <div class="flex items-center justify-between text-[10px] font-mono font-bold ${chequeEstourCard > 0 ? 'text-red-500' : 'text-[#D96234]'}">
                    <span>${chequeEstourCard > 0 ? '🆘 CHEQUE ESPECIAL ESTOURADO' : '🚨 CHEQUE ESPECIAL ACIONADO'}</span>
                    <span class="maskable-value">Usado: R$ ${formatarMoedaBR(chequeUsadoCard)} / R$ ${formatarMoedaBR(chequeLimCard)}</span>
                </div>
                <div class="w-full h-1.5 bg-black/15 rounded-full overflow-hidden">
                    <div class="${chequeEstourCard > 0 ? 'bg-red-500' : 'bg-[#D96234]'} h-full rounded-full" style="width: ${pctChequeUso}%"></div>
                </div>
                <div class="flex items-center justify-between text-[10px] font-mono text-muted">
                    <span>${chequeEstourCard > 0 ? 'Ultrapassou o teto em +R$ ' + formatarMoedaBR(chequeEstourCard) : 'Puxado automaticamente após zerar o débito'}</span>
                    <strong class="${chequeEstourCard > 0 ? 'text-red-500' : 'text-emerald-500'} maskable-value">Restam R$ ${formatarMoedaBR(chequeDispCard)}</strong>
                </div>
            </div>
        ` : `
            <div class="text-[10px] font-mono px-2.5 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 flex items-center justify-between">
                <span>🛡️ Cheque Especial (reserva automática):</span>
                <strong class="maskable-value">R$ ${formatarMoedaBR(chequeLimCard)} livre</strong>
            </div>
        `) : '';

        const metricasHtml = isDeb ? `
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div class="p-2.5 rounded-xl bg-input border">
                    <span class="text-[9px] uppercase text-muted block">Saldo Inicial</span>
                    <strong class="text-xs font-mono block mt-0.5 maskable-value">R$ ${formatarMoedaBR(limBase)}</strong>
                </div>
                <div class="p-2.5 rounded-xl bg-input border border-emerald-500/30">
                    <span class="text-[9px] uppercase text-emerald-500 font-bold block">+ Entradas</span>
                    <strong class="text-xs font-mono text-emerald-500 block mt-0.5 maskable-value">+R$ ${formatarMoedaBR(entradasCard)}</strong>
                </div>
                <div class="p-2.5 rounded-xl bg-input border">
                    <span class="text-[9px] uppercase text-muted block">- Saídas Déb</span>
                    <strong class="text-xs font-mono text-[#D96234] block mt-0.5 maskable-value">-R$ ${formatarMoedaBR(gastoCard)}</strong>
                </div>
                <div class="p-2.5 rounded-xl bg-input border ${disponivelCard < 0 ? 'border-red-500/50' : 'border-emerald-500/40'}">
                    <span class="text-[9px] uppercase ${disponivelCard < 0 ? 'text-red-500' : 'text-emerald-500'} font-bold block">= Saldo Atual</span>
                    <strong class="text-xs font-mono ${disponivelCard < 0 ? 'text-red-500' : 'text-emerald-500'} block mt-0.5 maskable-value">R$ ${formatarMoedaBR(disponivelCard)}</strong>
                </div>
            </div>
            ${blocoChequeEspecialHtml}
            ${Math.abs(ajusteCard) >= 0.01 ? `
            <div class="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-[#706194]/10 border border-[#706194]/25 text-[#706194] flex items-center justify-between">
                <span>🎯 Calibrado com App do Banco:</span>
                <strong class="maskable-value">${ajusteCard >= 0 ? '+' : '-'}R$ ${formatarMoedaBR(Math.abs(ajusteCard))}</strong>
            </div>
            ` : ''}
        ` : `
            <div class="flex items-center justify-between text-[10px] font-mono px-2.5 py-1.5 rounded-xl bg-[#40628D]/10 border border-[#40628D]/25 text-[#40628D]">
                <span>📅 Ciclo Fatura Aberta: <strong>${cicloInfo.labelCicloAberto}</strong></span>
                <span>${cicloInfo.faturaMesAtualJaFechou ? '✅ Fatura anterior fechada' : '🔓 Ciclo em andamento'}</span>
            </div>
            <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <div class="p-2.5 rounded-xl bg-input border">
                    <span class="text-[9px] uppercase text-muted block">Fatura Aberta</span>
                    <strong class="text-xs font-mono text-[#D96234] block mt-0.5 maskable-value">R$ ${formatarMoedaBR(gastoCard)}</strong>
                </div>
                <div class="p-2.5 rounded-xl bg-input border">
                    <span class="text-[9px] uppercase text-muted block">Parcelas Fut.</span>
                    <strong class="text-xs font-mono text-[#40628D] block mt-0.5 maskable-value">R$ ${formatarMoedaBR(retidoCard)}</strong>
                </div>
                <div class="p-2.5 rounded-xl bg-input border">
                    <span class="text-[9px] uppercase text-muted block">Disponível</span>
                    <strong class="text-xs font-mono ${disponivelCard < 0 ? 'text-red-500' : 'text-emerald-500'} block mt-0.5 maskable-value">R$ ${formatarMoedaBR(disponivelCard)}</strong>
                </div>
                <div class="p-2.5 rounded-xl bg-input border">
                    <span class="text-[9px] uppercase text-muted block">Limite Total</span>
                    <strong class="text-xs font-mono block mt-0.5 maskable-value">R$ ${formatarMoedaBR(limBase)}</strong>
                </div>
            </div>
            ${fechPendCard > 0 ? `
            <div class="text-[10px] font-mono px-2.5 py-1.5 rounded-xl bg-[#D96234]/12 border border-[#D96234]/35 text-[#D96234] flex items-center justify-between">
                <span>⏳ Fatura Fechada Pendente (bloqueando limite):</span>
                <strong class="maskable-value">R$ ${formatarMoedaBR(fechPendCard)}</strong>
            </div>
            ` : (mov.faturaFechada > 0 ? `
            <div class="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-500 flex items-center justify-between">
                <span>✅ Fatura Fechada Anterior Quitada:</span>
                <strong class="maskable-value">R$ ${formatarMoedaBR(mov.faturaFechada)}</strong>
            </div>
            ` : '')}
            ${Math.abs(ajusteCard) >= 0.01 ? `
            <div class="text-[10px] font-mono px-2.5 py-1 rounded-lg bg-[#706194]/10 border border-[#706194]/25 text-[#706194] flex items-center justify-between">
                <span>🎯 Calibrado com App do Banco:</span>
                <strong class="maskable-value">${ajusteCard >= 0 ? '+' : '-'}R$ ${formatarMoedaBR(Math.abs(ajusteCard))}</strong>
            </div>
            ` : ''}
            ${mov.parcelasAtivas.length > 0 ? `
            <div class="flex flex-wrap gap-1.5 pt-1">
                ${mov.parcelasAtivas.map(p => `<span onclick="mudarAba('calendario')" class="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-[#40628D]/15 text-[#40628D] font-bold cursor-pointer hover:bg-[#40628D] hover:text-white transition" title="Ver no Calendário">💳 ${escapeHtml(p.desc)} (${p.parcelaAtual}/${p.totalParcelas}) • R$ ${formatarMoedaBR(p.valorRetido)} retidos</span>`).join('')}
            </div>
            ` : ''}
        `;

        cardsHtml.push(`
            <div class="bg-panel border ${excedeu ? 'border-red-500/60' : critico ? 'border-[#D96234]/50' : ''} rounded-3xl overflow-hidden shadow-sm fintech-kpi-card flex flex-col justify-between">
                <div class="bg-gradient-to-r ${ident.corBg} p-5 text-white flex items-start justify-between gap-3">
                    <div class="flex items-center gap-3 min-w-0">
                        <div class="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-sm border border-white/20 flex items-center justify-center font-extrabold text-xs font-mono shrink-0 shadow-inner">
                            ${ident.sigla}
                        </div>
                        <div class="truncate">
                            <div class="flex items-center gap-1.5 flex-wrap">
                                <span class="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-black/30 text-white/90 font-bold">
                                    ${isDeb ? '🏦 Débito / Conta' : '💳 Crédito'}
                                </span>
                                <span class="text-[10px] font-mono text-white/75">• ${escapeHtml(fechTexto)}</span>
                            </div>
                            <h4 class="text-base sm:text-lg font-extrabold tracking-tight truncate mt-1">${escapeHtml(c.nome_conta)}</h4>
                        </div>
                    </div>
                    <button onclick="removerCartaoIndividual('${escNome}', ${idx})" class="w-8 h-8 rounded-xl bg-black/25 hover:bg-red-500/80 text-white/75 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0" title="Excluir cartão">
                        <i class="fa-solid fa-trash text-xs"></i>
                    </button>
                </div>

                <div class="p-5 space-y-4 flex-1 flex flex-col justify-between">
                    <div class="space-y-3">
                        <div class="flex items-center justify-between gap-2">
                            <span class="text-[10px] font-mono uppercase tracking-wider text-muted">${isDeb ? 'Fluxo da Conta (+ Entradas / - Saídas)' : 'Fatura + Parcelas Retidas no Limite'}</span>
                            ${statusBadgeHtml}
                        </div>

                        ${metricasHtml}

                        <div class="space-y-1.5 pt-1">
                            <div class="flex justify-between text-[11px] font-mono">
                                <span class="text-muted">${excedeu ? 'Excedido em R$ ' + formatarMoedaBR(Math.abs(disponivelCard)) : (isDeb ? 'Saídas sobre Entradas+Base' : 'Limite Comprometido (Fatura + Parcelas)')}</span>
                                <strong class="${excedeu ? 'text-red-500' : critico ? 'text-[#D96234]' : 'text-emerald-500'}">${pctUso}% ${isDeb ? 'movimentado' : 'ocupado'}</strong>
                            </div>
                            <div class="w-full h-2 bg-input rounded-full overflow-hidden border">
                                <div class="${corBarra} h-full rounded-full transition-all duration-300" style="width: ${pctBarra}%"></div>
                            </div>
                        </div>
                    </div>

                    <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-3 border-t border-subtle">
                        <button onclick="abrirModalLimite(${idx})" class="py-2.5 px-2 rounded-xl bg-[#40628D]/15 hover:bg-[#40628D] text-[#40628D] hover:text-white font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer fintech-press" title="Ajustar limite, saldo base, nome ou fechamento">
                            <i class="fa-solid fa-sliders"></i> Ajustar
                        </button>
                        <button onclick="abrirModalCalibrarCartao(${idx}, ${Number(disponivelCard.toFixed(2))})" class="py-2.5 px-2 rounded-xl bg-[#706194]/15 hover:bg-[#706194] text-[#706194] hover:text-white font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer fintech-press" title="Bater limite disponível exato com o app do banco">
                            <i class="fa-solid fa-bullseye"></i> Calibrar
                        </button>
                        <button onclick="lancarDiretoNoCartao('${escNome}', ${isDeb})" class="py-2.5 px-2 rounded-xl bg-input hover:border-[#D96234] border font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer fintech-press" title="Lançar saída ou compra parcelada neste cartão">
                            <i class="fa-solid fa-minus text-[#D96234]"></i> Saída
                        </button>
                        ${isDeb ? `
                        <button onclick="lancarEntradaDiretoNaConta('${escNome}')" class="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-500 hover:text-white font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer fintech-press" title="Adicionar Entrada/Receita que aumenta o saldo deste cartão de débito">
                            <i class="fa-solid fa-plus"></i> Entrada
                        </button>
                        ` : `
                        <button onclick="pagarFaturaCartaoIndividual('${escNome}', ${fechPendCard > 0 ? fechPendCard : gastoCard})" class="py-2.5 px-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500 text-emerald-500 hover:text-white font-bold text-[11px] transition flex items-center justify-center gap-1 cursor-pointer fintech-press" title="Dar baixa/pagar fatura e liberar limite deste cartão">
                            <i class="fa-solid fa-check-double"></i> Pagar
                        </button>
                        `}
                    </div>
                </div>
            </div>
        `);
    });

    grid.innerHTML = cardsHtml.join('');

    if (_executarSimuladorHook) _executarSimuladorHook();
}

function lancarEntradaDiretoNaConta(nomeConta) {
    if (_abrirModalRegistroHook) _abrirModalRegistroHook('Receita');
    const inputPrompt = document.getElementById('modalPromptInput');
    if (inputPrompt) {
        inputPrompt.value = 'Recebi na conta ' + nomeConta + ': ';
        inputPrompt.focus();
    }
}

function lancarDiretoNoCartao(nomeCartao, isDeb) {
    if (_abrirModalRegistroHook) _abrirModalRegistroHook('Despesa');
    const inputPrompt = document.getElementById('modalPromptInput');
    if (inputPrompt) {
        const prefixoMetodo = isDeb ? 'no débito ' : 'no cartão de crédito ';
        inputPrompt.value = prefixoMetodo + nomeCartao + ': ';
        inputPrompt.focus();
    }
}

function atualizarLabelsModalCartao() {
    const tipo = document.getElementById('selectTipoCartao')?.value || 'Cartão de Crédito';
    const isDeb = normalizarTextoSimples(tipo).includes('debito');
    const lblVal = document.getElementById('labelValorModalCartao');
    const boxCiclo = document.getElementById('boxDatasCicloCartao');
    const boxObsDeb = document.getElementById('boxObsDebitoCartao');
    if (lblVal) lblVal.innerText = isDeb ? 'Saldo Base Inicial da Conta (R$)' : 'Limite Total do Cartão (R$)';
    if (boxCiclo) boxCiclo.classList.toggle('hidden', isDeb);
    if (boxObsDeb) boxObsDeb.classList.toggle('hidden', !isDeb);
    atualizarPreviewCicloModal();
}

function calcularFechamentoAproximadoModal() {
    const inpFech = document.getElementById('inputDiaFechamentoCartao');
    const inpVenc = document.getElementById('inputDiaVencimentoCartao');
    if (!inpVenc) return;
    const dVenc = parseInt(inpVenc.value, 10);
    if (dVenc >= 1 && dVenc <= 31 && inpFech && !inpFech.value) {
        inpFech.placeholder = '~Dia ' + (((dVenc - 7 - 1 + 30) % 30) + 1) + ' (auto)';
    }
    atualizarPreviewCicloModal();
}

function atualizarPreviewCicloModal() {
    const hint = document.getElementById('hintCicloFechamentoModal');
    if (!hint) return;
    const dFechRaw = parseInt((document.getElementById('inputDiaFechamentoCartao') || {}).value, 10);
    const dVencRaw = parseInt((document.getElementById('inputDiaVencimentoCartao') || {}).value, 10);
    let strPreview = 'Fecha Dia 10 • Vence Dia 17';
    if (dFechRaw >= 1 && dFechRaw <= 31 && dVencRaw >= 1 && dVencRaw <= 31) {
        strPreview = 'Fecha Dia ' + String(dFechRaw).padStart(2, '0') + ' • Vence Dia ' + String(dVencRaw).padStart(2, '0');
    } else if (dFechRaw >= 1 && dFechRaw <= 31) {
        const vCalc = ((dFechRaw + 7 - 1) % 30) + 1;
        strPreview = 'Fecha Dia ' + String(dFechRaw).padStart(2, '0') + ' • Vence Dia ' + String(vCalc).padStart(2, '0');
    } else if (dVencRaw >= 1 && dVencRaw <= 31) {
        const fCalc = ((dVencRaw - 7 - 1 + 30) % 30) + 1;
        strPreview = 'Fecha ~Dia ' + String(fCalc).padStart(2, '0') + ' • Vence Dia ' + String(dVencRaw).padStart(2, '0');
    }
    const ciclo = extrairCicloFechamentoCartaoFront(strPreview);
    hint.innerHTML = '📅 <strong>' + ciclo.labelResumo + '</strong> — Fatura em Aberto atual: <strong>' + ciclo.labelCicloAberto + '</strong> (faturas anteriores já fechadas não são somadas).';
}

function abrirModalLimite(idx = -1) {
    state.cardEdit.indice = (typeof idx === 'number' && idx >= 0 && idx < state.contasCartoes.length) ? idx : -1;
    const tituloEl = document.getElementById('tituloModalCartao');
    const subEl = document.getElementById('subtituloModalCartao');
    const btnEl = document.getElementById('btnConfirmarLimite');
    const inpDiaFech = document.getElementById('inputDiaFechamentoCartao');
    const inpDiaVenc = document.getElementById('inputDiaVencimentoCartao');
    const inpChequeEsp = document.getElementById('inputChequeEspecialCartao');

    if (state.cardEdit.indice !== -1) {
        const c = state.contasCartoes[state.cardEdit.indice];
        state.cardEdit.nomeOriginal = c.nome_conta;
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        document.getElementById('inputNomeCartao').value = c.nome_conta || '';
        document.getElementById('selectTipoCartao').value = isDeb ? 'Cartão de Débito' : 'Cartão de Crédito';
        document.getElementById('inputNovoLimiteValor').value = Number(c.limite_total) > 0 ? c.limite_total : (c.saldo_atual || '');
        document.getElementById('inputFechamentoCartao').value = c.fechamento || (isDeb ? 'Débito / Conta' : 'Dia 10');
        if (inpChequeEsp) inpChequeEsp.value = isDeb && Number(c.cheque_especial) > 0 ? c.cheque_especial : '';
        if (!isDeb) {
            const ciclo = extrairCicloFechamentoCartaoFront(c.fechamento);
            if (inpDiaFech) inpDiaFech.value = ciclo.ehFechamentoEstimado ? '' : String(ciclo.diaFechamento);
            if (inpDiaVenc) inpDiaVenc.value = String(ciclo.diaVencimento);
        } else {
            if (inpDiaFech) inpDiaFech.value = '';
            if (inpDiaVenc) inpDiaVenc.value = '';
        }
        if (tituloEl) tituloEl.innerHTML = '<i class="fa-solid fa-sliders"></i> Ajustar Cartão: ' + escapeHtml(c.nome_conta);
        if (subEl) subEl.innerText = 'Altere o limite total, saldo base da conta, cheque especial ou datas da fatura.';
        if (btnEl) btnEl.innerText = 'Salvar Ajustes do Cartão';
    } else {
        state.cardEdit.nomeOriginal = '';
        document.getElementById('inputNomeCartao').value = '';
        document.getElementById('selectTipoCartao').value = 'Cartão de Crédito';
        document.getElementById('inputNovoLimiteValor').value = '';
        document.getElementById('inputFechamentoCartao').value = '';
        if (inpChequeEsp) inpChequeEsp.value = '';
        if (inpDiaFech) inpDiaFech.value = '10';
        if (inpDiaVenc) inpDiaVenc.value = '17';
        if (tituloEl) tituloEl.innerHTML = '<i class="fa-solid fa-credit-card"></i> Cadastrar Novo Cartão / Conta';
        if (subEl) subEl.innerText = 'Adicione um novo cartão de crédito (com ciclo de fechamento) ou conta de débito (com Cheque Especial opcional).';
        if (btnEl) btnEl.innerText = 'Salvar Novo Cartão';
    }

    atualizarLabelsModalCartao();
    const m = document.getElementById('modalLimiteCartao');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
}

function fecharModalLimite() {
    const m = document.getElementById('modalLimiteCartao');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
    state.cardEdit.indice = -1;
    state.cardEdit.nomeOriginal = '';
}

async function confirmarNovoLimite() {
    const nome = (document.getElementById('inputNomeCartao')?.value || '').trim() || 'Cartão Principal';
    const tipo = document.getElementById('selectTipoCartao')?.value || 'Cartão de Crédito';
    const lim = parseFloat(document.getElementById('inputNovoLimiteValor')?.value) || 0;
    const isDeb = normalizarTextoSimples(tipo).includes('debito');
    const chequeEsp = isDeb ? Math.max(0, parseFloat(document.getElementById('inputChequeEspecialCartao')?.value) || 0) : 0;
    let fech = (document.getElementById('inputFechamentoCartao')?.value || '').trim() || 'Débito / Conta';

    if (!isDeb) {
        const dFechRaw = parseInt((document.getElementById('inputDiaFechamentoCartao') || {}).value, 10);
        const dVencRaw = parseInt((document.getElementById('inputDiaVencimentoCartao') || {}).value, 10);
        if (dFechRaw >= 1 && dFechRaw <= 31 && dVencRaw >= 1 && dVencRaw <= 31) {
            fech = 'Fecha Dia ' + String(dFechRaw).padStart(2, '0') + ' • Vence Dia ' + String(dVencRaw).padStart(2, '0');
        } else if (dFechRaw >= 1 && dFechRaw <= 31) {
            const vCalc = ((dFechRaw + 7 - 1) % 30) + 1;
            fech = 'Fecha Dia ' + String(dFechRaw).padStart(2, '0') + ' • Vence Dia ' + String(vCalc).padStart(2, '0');
        } else if (dVencRaw >= 1 && dVencRaw <= 31) {
            const fCalc = ((dVencRaw - 7 - 1 + 30) % 30) + 1;
            fech = 'Fecha ~Dia ' + String(fCalc).padStart(2, '0') + ' • Vence Dia ' + String(dVencRaw).padStart(2, '0');
        } else {
            fech = 'Fecha Dia 10 • Vence Dia 17';
        }
    }

    const nomeOrig = state.cardEdit.nomeOriginal || nome;

    if (state.cardEdit.indice !== -1 && state.contasCartoes[state.cardEdit.indice]) {
        state.contasCartoes[state.cardEdit.indice] = {
            ...state.contasCartoes[state.cardEdit.indice],
            nome_conta: nome,
            tipo,
            limite_total: lim,
            saldo_atual: lim,
            fechamento: fech,
            cheque_especial: chequeEsp
        };
    } else {
        const idxExistente = state.contasCartoes.findIndex(c => normalizarTextoSimples(c.nome_conta) === normalizarTextoSimples(nome));
        if (idxExistente !== -1) {
            state.contasCartoes[idxExistente] = {
                ...state.contasCartoes[idxExistente],
                nome_conta: nome,
                tipo,
                limite_total: lim,
                saldo_atual: lim,
                fechamento: fech,
                cheque_especial: chequeEsp
            };
        } else {
            state.contasCartoes.push({
                nome_conta: nome,
                tipo,
                limite_total: lim,
                saldo_atual: lim,
                gasto_mes: 0,
                fechamento: fech,
                cheque_especial: chequeEsp
            });
        }
    }

    salvarBancoLocal();
    triggerRefresh();
    fecharModalLimite();
    mostrarToast(`Cartão "${nome}" salvo com sucesso!`, 'ok');

    await enviarPostServidor({
        origem: 'frontend',
        acao: 'salvar_cartao',
        nome_conta: nome,
        nome_original: nomeOrig,
        tipo,
        limite_total: lim,
        saldo_atual: lim,
        fechamento: fech,
        cheque_especial: chequeEsp
    });
}

async function pagarFaturaCartaoIndividual(nomeCartao, valorFatura) {
    const hojeBR = new Date().toLocaleDateString('pt-BR');
    const descBaixa = 'Pagamento Fatura Cartão ' + nomeCartao;
    state.compromissos.forEach(c => {
        if (normalizarTextoSimples(c.desc).includes(normalizarTextoSimples(nomeCartao))) {
            c.status = 'Pago';
        }
    });
    state.transacoes.unshift({
        id: 'TX-' + Date.now(),
        data: hojeBR,
        tipo: 'Despesa',
        categoria: 'Imprevistos e Taxas',
        descricao: descBaixa,
        valor: Number(valorFatura) || 0,
        pagamento: 'Boleto Pago',
        status: 'Pago',
        membro: localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'Principal'
    });
    salvarBancoLocal();
    triggerRefresh();
    mostrarToast(`Fatura ${nomeCartao} paga! Limite liberado.`, 'ok');

    await enviarPostServidor({
        origem: 'frontend',
        acao: 'pagar_boleto',
        descricao: 'fatura cartão ' + nomeCartao,
        valor: Number(valorFatura) || 0
    });
}

let _idxCalibrando = -1;

function abrirModalCalibrarCartao(idx, disponivelAtual) {
    const c = state.contasCartoes[idx];
    if (!c) return;
    _idxCalibrando = idx;
    const titulo = document.getElementById('calibrarNomeCartao');
    const atual = document.getElementById('calibrarValorAtual');
    const inp = document.getElementById('inputValorRealCalibrar');
    if (titulo) titulo.innerText = c.nome_conta;
    if (atual) atual.innerText = 'R$ ' + formatarMoedaBR(disponivelAtual);
    if (inp) {
        inp.value = String(Number(disponivelAtual || 0).toFixed(2));
        setTimeout(() => inp.focus(), 80);
    }
    const m = document.getElementById('modalCalibrarCartao');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
}

function fecharModalCalibrarCartao() {
    const m = document.getElementById('modalCalibrarCartao');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
    _idxCalibrando = -1;
}

async function confirmarCalibragemCartao() {
    if (_idxCalibrando < 0 || !state.contasCartoes[_idxCalibrando]) return;
    const inp = document.getElementById('inputValorRealCalibrar');
    const valorReal = parseFloat(inp ? inp.value : '');
    if (isNaN(valorReal)) {
        mostrarToast('Digite o valor disponível exato mostrado no app do banco.', 'warn');
        return;
    }

    const c = state.contasCartoes[_idxCalibrando];
    const movPorCartao = calcularMovimentacaoDetalhadaCartoes();
    const mov = movPorCartao[_idxCalibrando] || { gastoMes: 0, faturaFechadaPendente: 0, retidoParcelas: 0, entradasConta: 0 };
    const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
    const limBase = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);

    const semCalibragem = isDeb
        ? (limBase + mov.entradasConta - mov.gastoMes)
        : (limBase - (mov.gastoMes + (mov.faturaFechadaPendente || 0) + mov.retidoParcelas));

    c.ajuste_calibragem = Number((valorReal - semCalibragem).toFixed(2));
    c.saldo_atual = valorReal;

    salvarBancoLocal();
    triggerRefresh();
    fecharModalCalibrarCartao();
    mostrarToast(`Cartão ${c.nome_conta} calibrado para R$ ${formatarMoedaBR(valorReal)}!`, 'ok');

    await enviarPostServidor({
        origem: 'frontend',
        acao: 'calibrar_cartao',
        nome_conta: c.nome_conta,
        limite_disponivel_real: valorReal
    });
}

async function removerCartaoIndividual(nome, idx) {
    state.contasCartoes.splice(idx, 1);
    salvarBancoLocal();
    triggerRefresh();
    mostrarToast(`Cartão "${nome}" excluído.`, 'ok');
    await enviarPostServidor({
        origem: 'frontend',
        acao: 'deletar_item',
        tipo_alvo: 'cartao',
        id: nome
    });
}

function simularImpactoCompra() {
    const inputVal = document.getElementById('simValorCompra');
    const selectCard = document.getElementById('simSelectCartao');
    const selectParc = document.getElementById('simQuickParcelas');
    const badge = document.getElementById('simuladorVereditoBadge');
    const texto = document.getElementById('simResultadoTexto');
    if (!inputVal || !selectCard || !badge || !texto) return;

    const valorCompra = parseFloat(inputVal.value) || 0;
    const qtdParcelas = selectParc ? Math.max(1, parseInt(selectParc.value, 10) || 1) : 1;
    if (valorCompra <= 0) {
        badge.className = 'text-[11px] font-mono font-bold px-3 py-1 rounded-xl bg-input text-muted';
        badge.innerText = 'Digite um valor para simular';
        texto.className = 'text-xs font-mono font-bold mt-0.5 text-muted';
        texto.innerText = 'Veja o limite retido e o valor por mês.';
        return;
    }

    const movPorCartao = calcularMovimentacaoDetalhadaCartoes();
    const sel = selectCard.value;

    let limAlvo = 0, comprometidoAtual = 0, nomeAlvo = 'Consolidado';
    if (sel !== '__geral__' && state.contasCartoes[Number(sel)]) {
        const idx = Number(sel);
        const c = state.contasCartoes[idx];
        const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
        const base = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
        const mov = movPorCartao[idx] || { gastoMes: 0, entradasConta: 0, totalComprometidoCredito: 0 };
        limAlvo = isDeb ? (base + mov.entradasConta) : base;
        comprometidoAtual = isDeb ? mov.gastoMes : mov.totalComprometidoCredito;
        nomeAlvo = c.nome_conta;
    } else {
        state.contasCartoes.forEach((c, idx) => {
            const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
            const base = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
            const mov = movPorCartao[idx] || { gastoMes: 0, entradasConta: 0, totalComprometidoCredito: 0 };
            limAlvo += isDeb ? (base + mov.entradasConta) : base;
            comprometidoAtual += isDeb ? mov.gastoMes : mov.totalComprometidoCredito;
        });
    }

    const valorParcela = valorCompra / qtdParcelas;
    const novoComprometidoTotal = comprometidoAtual + valorCompra;
    const dispAposCompra = limAlvo - novoComprometidoTotal;
    const pctNovo = limAlvo > 0 ? Math.round((novoComprometidoTotal / limAlvo) * 100) : 0;

    const hoje = new Date();
    const diasRest = Math.max(1, new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate() - hoje.getDate());
    const metaMensal = obterMetaMensal();

    if (limAlvo > 0 && dispAposCompra < 0) {
        badge.className = 'text-[11px] font-mono font-bold px-3 py-1 rounded-xl bg-red-500/20 text-red-500';
        badge.innerText = '🚨 Excede o Limite Total de ' + nomeAlvo;
        texto.className = 'text-xs font-mono font-bold mt-0.5 text-red-500';
        texto.innerText = 'Faltam R$ ' + formatarMoedaBR(Math.abs(dispAposCompra)) + ' no limite total (' + qtdParcelas + 'x de R$ ' + formatarMoedaBR(valorParcela) + ').';
    } else if (limAlvo > 0 && pctNovo >= 80) {
        badge.className = 'text-[11px] font-mono font-bold px-3 py-1 rounded-xl bg-[#D96234]/20 text-[#D96234]';
        badge.innerText = '⚠️ Atenção: Limite ficará em ' + pctNovo + '%';
        texto.className = 'text-xs font-mono font-bold mt-0.5 text-[#D96234]';
        texto.innerText = qtdParcelas + 'x de R$ ' + formatarMoedaBR(valorParcela) + '/mês • Restam R$ ' + formatarMoedaBR(dispAposCompra) + ' livres.';
    } else {
        badge.className = 'text-[11px] font-mono font-bold px-3 py-1 rounded-xl bg-emerald-500/20 text-emerald-500';
        badge.innerText = '🟢 Compra Aprovada (' + qtdParcelas + 'x de R$ ' + formatarMoedaBR(valorParcela) + ')';
        texto.className = 'text-xs font-mono font-bold mt-0.5 text-emerald-500';
        texto.innerText = (limAlvo > 0 ? 'Livre após travar ' + qtdParcelas + 'x: R$ ' + formatarMoedaBR(dispAposCompra) : 'Parcela: R$ ' + formatarMoedaBR(valorParcela)) + (metaMensal > 0 ? ' • Burn Rate: -R$ ' + formatarMoedaBR(valorParcela / diasRest) + '/dia' : '');
    }
}

    Object.assign(F, { registerCardsHooks, obterIdentidadeVisualBanco, extrairInfoParcelaCompromisso, extrairCicloFechamentoCartaoFront, parseDataCompletaBRFront, calcularMovimentacaoDetalhadaCartoes, calcularGastosIndividuaisCartoesNoMes, renderCartoes, lancarEntradaDiretoNaConta, lancarDiretoNoCartao, atualizarLabelsModalCartao, calcularFechamentoAproximadoModal, atualizarPreviewCicloModal, abrirModalLimite, fecharModalLimite, confirmarNovoLimite, pagarFaturaCartaoIndividual, abrirModalCalibrarCartao, fecharModalCalibrarCartao, confirmarCalibragemCartao, removerCartaoIndividual, simularImpactoCompra });
})(window.FinOps = window.FinOps || {});
