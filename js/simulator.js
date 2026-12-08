(function (F) {
    'use strict';
    const { STORAGE_KEYS, state, salvarBancoLocal, estaEmModoNuvem, triggerRefresh, enviarPostServidor, calcularMovimentacaoDetalhadaCartoes, normalizarTextoSimples, classificarCategoriaOficial, formatarMoedaBR, escapeHtml, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — SIMULADOR COMPLETO "POSSO COMPRAR?" (1x A 24x)
// ============================================================================


let _mudarAbaHook = null;

function registerSimulatorHooks({ mudarAba }) {
    _mudarAbaHook = mudarAba;
}

function executarSimuladorCompleto() {
    const inpVal = document.getElementById('simFullValor');
    const inpDesc = document.getElementById('simFullDesconto');
    const selCard = document.getElementById('simFullCartao');
    const selNat = document.getElementById('simFullNatureza');
    const selParc = document.getElementById('simFullParcelas');
    const selParcAtual = document.getElementById('simFullParcelaAtual');
    if (!inpVal || !selCard || !selParc || !selParcAtual) return;

    const valorTotal = parseFloat(inpVal.value) || 0;
    const pctDesconto = Math.max(0, Math.min(90, parseFloat(inpDesc ? inpDesc.value : '0') || 0));
    const totalParcelas = Math.max(1, parseInt(selParc.value, 10) || 1);
    let parcelaAtual = Math.max(1, parseInt(selParcAtual.value, 10) || 1);
    if (parcelaAtual > totalParcelas) {
        parcelaAtual = totalParcelas;
        selParcAtual.value = String(totalParcelas);
    }

    const parcelasRestantes = totalParcelas - parcelaAtual + 1;
    const valorParcela = valorTotal > 0 ? (valorTotal / totalParcelas) : 0;
    const valorComprometidoRestante = valorParcela * parcelasRestantes;
    const valorComDescontoVista = valorTotal * (1 - pctDesconto / 100);
    const economiaVista = valorTotal - valorComDescontoVista;

    const lblResumo = document.getElementById('simFullResumoParcelaLabel');
    if (lblResumo) {
        lblResumo.innerText = totalParcelas > 1
            ? (parcelaAtual > 1 ? ('Parcela ' + parcelaAtual + '/' + totalParcelas + ' (' + parcelasRestantes + 'x restantes)') : (totalParcelas + 'x de R$ ' + formatarMoedaBR(valorParcela)))
            : '1x à vista';
    }

    const movPorCartao = calcularMovimentacaoDetalhadaCartoes();
    const cardSel = selCard.value;
    let tetoDisponivelAntes = 0;
    let limBrutoAlvo = 0;
    let comprometidoAntes = 0;
    let chequeLimiteAlvo = 0;
    let nomeAlvo = 'Cartão / Conta';
    let ehDebitoAlvo = cardSel === '__geral_debito__';

    if (!cardSel.startsWith('__') && state.contasCartoes[Number(cardSel)]) {
        const idx = Number(cardSel);
        const c = state.contasCartoes[idx];
        ehDebitoAlvo = normalizarTextoSimples(c.tipo).includes('debito');
        const base = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
        const mov = movPorCartao[idx] || { gastoMes: 0, entradasConta: 0, totalComprometidoCredito: 0, ajusteCalibragem: 0, chequeLimite: 0 };
        limBrutoAlvo = ehDebitoAlvo ? (base + mov.entradasConta) : base;
        comprometidoAntes = ehDebitoAlvo ? mov.gastoMes : mov.totalComprometidoCredito;
        tetoDisponivelAntes = limBrutoAlvo - comprometidoAntes + (mov.ajusteCalibragem || 0);
        chequeLimiteAlvo = ehDebitoAlvo ? (mov.chequeLimite || 0) : 0;
        nomeAlvo = c.nome_conta;
    } else if (cardSel === '__geral_debito__') {
        let ajusteDeb = 0;
        state.contasCartoes.forEach((c, idx) => {
            if (normalizarTextoSimples(c.tipo).includes('debito')) {
                const base = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
                const mov = movPorCartao[idx] || { gastoMes: 0, entradasConta: 0, ajusteCalibragem: 0, chequeLimite: 0 };
                limBrutoAlvo += base + mov.entradasConta;
                comprometidoAntes += mov.gastoMes;
                ajusteDeb += mov.ajusteCalibragem || 0;
                chequeLimiteAlvo += mov.chequeLimite || 0;
            }
        });
        tetoDisponivelAntes = limBrutoAlvo - comprometidoAntes + ajusteDeb;
        nomeAlvo = 'Saldo Débito Consolidado';
    } else {
        let ajusteCred = 0;
        state.contasCartoes.forEach((c, idx) => {
            if (!normalizarTextoSimples(c.tipo).includes('debito')) {
                const base = Number(c.limite_total) > 0 ? Number(c.limite_total) : (Number(c.saldo_atual) || 0);
                const mov = movPorCartao[idx] || { totalComprometidoCredito: 0, ajusteCalibragem: 0 };
                limBrutoAlvo += base;
                comprometidoAntes += mov.totalComprometidoCredito;
                ajusteCred += mov.ajusteCalibragem || 0;
            }
        });
        tetoDisponivelAntes = limBrutoAlvo - comprometidoAntes + ajusteCred;
        nomeAlvo = 'Crédito Consolidado';
    }

    const saldoAposCompra = tetoDisponivelAntes - valorComprometidoRestante;
    const pctOcupadoApos = limBrutoAlvo > 0 ? Math.round(((comprometidoAntes + valorComprometidoRestante) / limBrutoAlvo) * 100) : 0;

    const hoje = new Date();
    const diasRest = Math.max(1, new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate() - hoje.getDate());
    const reducaoBurnDiario = valorParcela / diasRest;

    const elRetido = document.getElementById('simCardRetidoTotal');
    const elRetidoSub = document.getElementById('simCardRetidoSub');
    const elParcMes = document.getElementById('simCardParcelaMes');
    const elBurnSub = document.getElementById('simCardBurnRateSub');
    const elSaldoApos = document.getElementById('simCardSaldoApos');
    const elSaldoSub = document.getElementById('simCardSaldoSub');
    const elPill = document.getElementById('simFullVereditoPill');
    const elDiag = document.getElementById('simFullDiagnosticoTexto');
    const elZeroTag = document.getElementById('simFullZeroSpendTag');
    const elCronGrid = document.getElementById('simFullCronogramaGrid');
    const elMesTerm = document.getElementById('simFullMesTerminoBadge');

    if (elRetido) elRetido.innerText = 'R$ ' + formatarMoedaBR(valorComprometidoRestante);
    if (elRetidoSub) elRetidoSub.innerText = parcelasRestantes + 'x restante(s) de R$ ' + formatarMoedaBR(valorParcela) + ' retidas em ' + nomeAlvo;
    if (elParcMes) elParcMes.innerText = 'R$ ' + formatarMoedaBR(valorParcela) + ' / mês';
    if (elBurnSub) elBurnSub.innerText = 'Reduz seu Burn Rate diário em -R$ ' + formatarMoedaBR(reducaoBurnDiario) + '/dia';
    if (elSaldoApos) {
        elSaldoApos.innerText = 'R$ ' + formatarMoedaBR(saldoAposCompra);
        elSaldoApos.className = 'text-xl font-extrabold font-mono maskable-value ' + (saldoAposCompra < 0 ? 'text-red-500' : 'text-emerald-500');
    }
    if (elSaldoSub) elSaldoSub.innerText = limBrutoAlvo > 0 ? (pctOcupadoApos + '% do limite/saldo total ocupado') : 'Cadastre um cartão para ver a folga exata';

    const ehSuperfluo = selNat && selNat.value === 'superfluo';
    if (elZeroTag) {
        elZeroTag.className = 'text-[10px] font-mono font-bold px-2.5 py-0.5 rounded-md ' + (ehSuperfluo ? 'bg-[#D96234]/15 text-[#D96234]' : 'bg-emerald-500/15 text-emerald-500');
        elZeroTag.innerText = ehSuperfluo ? 'Quebra Dia Zero Spend hoje' : 'Preserva Disciplina Zero Spend 🛡️';
    }

    if (valorTotal <= 0) {
        if (elPill) {
            elPill.className = 'px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold bg-input border text-muted';
            elPill.innerText = 'Preencha os dados da compra abaixo';
        }
        if (elDiag) elDiag.innerText = 'Digite o valor e escolha o cartão/conta ao lado para ver a análise completa de viabilidade financeira.';
        if (elCronGrid) elCronGrid.innerHTML = '<p class="text-xs text-muted col-span-full text-center py-6">Selecione o valor e o número de parcelas para visualizar o cronograma mês a mês.</p>';
        if (elMesTerm) elMesTerm.innerText = '—';
        return;
    }

    if (limBrutoAlvo > 0 && saldoAposCompra < 0) {
        if (elPill) {
            elPill.className = 'px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold bg-red-500/20 text-red-500 border border-red-500/40';
            if (ehDebitoAlvo && chequeLimiteAlvo > 0) {
                const deficit = Math.abs(saldoAposCompra);
                elPill.innerText = deficit > chequeLimiteAlvo
                    ? '🆘 Estoura até o Cheque Especial em +R$ ' + formatarMoedaBR(deficit - chequeLimiteAlvo)
                    : '🚨 Zera o Débito e aciona R$ ' + formatarMoedaBR(deficit) + ' do Cheque Especial!';
            } else {
                elPill.innerText = '🚨 Compra Não Recomendada: Excede o Limite Total em R$ ' + formatarMoedaBR(Math.abs(saldoAposCompra));
            }
        }
    } else if (limBrutoAlvo > 0 && pctOcupadoApos >= 80) {
        if (elPill) {
            elPill.className = 'px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold bg-[#D96234]/20 text-[#D96234] border border-[#D96234]/40';
            elPill.innerText = '⚠️ Cautela: ' + nomeAlvo + ' ficará com ' + pctOcupadoApos + '% do limite comprometido';
        }
    } else {
        if (elPill) {
            elPill.className = 'px-3.5 py-1.5 rounded-xl text-xs font-mono font-bold bg-emerald-500/20 text-emerald-500 border border-emerald-500/40';
            elPill.innerText = '🟢 Compra Viável! Cabe no limite total e no orçamento do mês';
        }
    }

    if (elDiag) {
        const txtDesconto = pctDesconto > 0
            ? ` Pagando à vista com <strong>${pctDesconto}% de desconto</strong> você desembolsa <strong>R$ ${formatarMoedaBR(valorComDescontoVista)}</strong> (economia imediata de <strong>R$ ${formatarMoedaBR(economiaVista)}</strong>).`
            : '';
        elDiag.innerHTML = `Ao dividir em <strong>${totalParcelas}x de R$ ${formatarMoedaBR(valorParcela)}</strong> (estando na <strong>${parcelaAtual}ª parcela</strong>), o banco retém <strong>R$ ${formatarMoedaBR(valorComprometidoRestante)}</strong> (${parcelasRestantes}x restantes) do limite total de <strong>${escapeHtml(nomeAlvo)}</strong>, mas sua fatura deste mês sobe apenas <strong>R$ ${formatarMoedaBR(valorParcela)}</strong>.` + txtDesconto;
    }

    if (elCronGrid) {
        const nomesMesesCurto = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'];
        let htmlCron = '';
        let ultimoMesLabel = '';
        for (let p = 1; p <= totalParcelas; p++) {
            const offset = p - parcelaAtual;
            const dtParcela = new Date(hoje.getFullYear(), hoje.getMonth() + offset, 1);
            const labelMesAno = nomesMesesCurto[dtParcela.getMonth()] + '/' + dtParcela.getFullYear();
            if (p === totalParcelas) ultimoMesLabel = labelMesAno;

            const jaPaga = p < parcelaAtual;
            const ehAtual = p === parcelaAtual;

            htmlCron += `
                <div class="p-3 rounded-xl border text-xs flex flex-col justify-between ${ehAtual ? 'border-[#D96234] bg-[#D96234]/10' : jaPaga ? 'bg-input/50 opacity-60' : 'bg-input'}">
                    <div class="flex items-center justify-between gap-1">
                        <span class="font-mono font-bold ${ehAtual ? 'text-[#D96234]' : jaPaga ? 'text-emerald-500' : 'text-[#40628D]'}">${p}/${totalParcelas}</span>
                        <span class="text-[10px] font-mono text-muted">${labelMesAno}</span>
                    </div>
                    <strong class="font-mono text-sm mt-1">R$ ${formatarMoedaBR(valorParcela)}</strong>
                    <span class="text-[9px] uppercase font-bold mt-1 ${ehAtual ? 'text-[#D96234]' : jaPaga ? 'text-emerald-500' : 'text-muted'}">
                        ${jaPaga ? '✓ Já Paga' : ehAtual ? '● Fatura Atual' : '📅 No Calendário'}
                    </span>
                </div>
            `;
        }
        elCronGrid.innerHTML = htmlCron;
        if (elMesTerm) elMesTerm.innerText = 'Quitação: ' + ultimoMesLabel;
    }
}

async function confirmarLancamentoSimulador() {
    const descInput = document.getElementById('simFullDesc');
    const valInput = document.getElementById('simFullValor');
    const selCard = document.getElementById('simFullCartao');
    const selNat = document.getElementById('simFullNatureza');
    const selParc = document.getElementById('simFullParcelas');
    const selParcAtual = document.getElementById('simFullParcelaAtual');
    const inpDia = document.getElementById('simFullDiaVenc');

    const valorTotal = parseFloat(valInput ? valInput.value : '0') || 0;
    if (valorTotal <= 0) {
        mostrarToast('Informe o valor total da compra antes de lançar.', 'warn');
        return;
    }

    const descBase = (descInput && descInput.value.trim()) ? descInput.value.trim() : 'Compra Planejada';
    const totalParcelas = Math.max(1, parseInt(selParc ? selParc.value : '1', 10) || 1);
    const parcelaAtual = Math.min(totalParcelas, Math.max(1, parseInt(selParcAtual ? selParcAtual.value : '1', 10) || 1));
    const valorParcela = Number((valorTotal / totalParcelas).toFixed(2));
    const diaVenc = (inpDia && inpDia.value.trim()) ? inpDia.value.trim() : 'Dia 10';

    let metodoNome = 'Cartão de Crédito';
    if (selCard) {
        if (selCard.value === '__geral_debito__') metodoNome = 'Cartão de Débito';
        else if (!selCard.value.startsWith('__') && state.contasCartoes[Number(selCard.value)]) {
            const c = state.contasCartoes[Number(selCard.value)];
            const isDeb = normalizarTextoSimples(c.tipo).includes('debito');
            metodoNome = (isDeb ? 'Cartão de Débito ' : 'Cartão de Crédito ') + c.nome_conta;
        }
    }

    const hoje = new Date();
    const dataHojeBR = hoje.toLocaleDateString('pt-BR');
    const mesRef = String(hoje.getMonth() + 1).padStart(2, '0');
    const anoRef = String(hoje.getFullYear());

    const catSugerida = (selNat && selNat.value === 'essencial') ? 'Moradia' : 'Cuidados Pessoais';
    const catOficial = classificarCategoriaOficial(descBase, 'Despesa', catSugerida);
    const descTx = totalParcelas > 1
        ? `${descBase} (${parcelaAtual}/${totalParcelas})`
        : descBase;

    state.transacoes.unshift({
        id: 'SIM-' + Date.now(),
        data: dataHojeBR,
        tipo: 'Despesa',
        categoria: catOficial,
        descricao: descTx,
        valor: valorParcela,
        pagamento: metodoNome,
        status: 'Confirmado',
        membro: localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'Principal'
    });

    if (totalParcelas > 1) {
        const freqTag = `Parcelado ${parcelaAtual}/${totalParcelas} (${mesRef}/${anoRef}) • ${metodoNome}`;
        state.compromissos.push({
            desc: descBase,
            valor: valorParcela,
            dia: diaVenc,
            frequencia: freqTag,
            assinatura: false,
            parcelado: true,
            parcela_atual: parcelaAtual,
            total_parcelas: totalParcelas,
            mes_ref: parseInt(mesRef, 10),
            ano_ref: parseInt(anoRef, 10),
            cartao: metodoNome
        });
    }

    salvarBancoLocal();
    triggerRefresh();
    mostrarToast(`Compra "${descBase}" lançada com sucesso!`, 'ok');

    if (estaEmModoNuvem()) {
        await enviarPostServidor({
            origem: 'frontend',
            acao: 'nova_operacao',
            dados: {
                acao: 'despesa',
                data: dataHojeBR,
                categoria: catOficial,
                descricao: descBase,
                valor: valorParcela,
                valor_total: valorTotal,
                metodo: metodoNome,
                parcelado: totalParcelas > 1,
                parcela_atual: parcelaAtual,
                total_parcelas: totalParcelas,
                dia_vencimento: diaVenc
            }
        });
    }

    if (descInput) descInput.value = '';
    if (valInput) valInput.value = '';
    if (_mudarAbaHook) _mudarAbaHook(totalParcelas > 1 ? 'calendario' : 'cartoes');
}

    Object.assign(F, { registerSimulatorHooks, executarSimuladorCompleto, confirmarLancamentoSimulador });
})(window.FinOps = window.FinOps || {});
