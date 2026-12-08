(function (F) {
    'use strict';
    const { state, salvarBancoLocal, estaEmModoNuvem, triggerRefresh, enviarPostServidor, extrairInfoParcelaCompromisso, normalizarTextoSimples, classificarCategoriaOficial, ehAssinaturaRecorrenteEstrita, formatarMoedaBR, escapeHtml, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — CALENDÁRIO VISUAL, BOLETOS, ASSINATURAS E PARCELAS
// ============================================================================


function filtrarCalendarioTipo(tipo) {
    state.filtroCalendarioTipo = tipo || 'todos';
    const botoes = document.querySelectorAll('#calFiltroBotoes button[data-cal-filter]');
    botoes.forEach(btn => {
        const f = btn.getAttribute('data-cal-filter');
        if (f === state.filtroCalendarioTipo) {
            btn.className = 'px-2.5 py-1 rounded-lg text-[10px] font-bold bg-[#D96234] text-white cursor-pointer transition';
        } else {
            btn.className = 'px-2.5 py-1 rounded-lg text-[10px] font-bold bg-input text-muted hover:text-[#D96234] cursor-pointer transition';
        }
    });
    renderCalendario();
}

function alternarCamposParceladoCalendario() {
    const sel = document.getElementById('calcFreq');
    const chk = document.getElementById('calcAssinatura');
    const bloco = document.getElementById('calcBlocoParcelado');
    if (!sel) return;
    if (chk) chk.checked = (sel.value === 'Assinatura Recorrente');
    if (bloco) {
        if (sel.value === 'Parcelado') bloco.classList.remove('hidden');
        else bloco.classList.add('hidden');
    }
}

function extrairDiaCompromissoNoMes(comp, mesZeroIdx, anoAlvo = state.calAnoAtual) {
    const infoParc = extrairInfoParcelaCompromisso(comp, mesZeroIdx, anoAlvo);
    if (infoParc.ehParcelado) {
        if (!infoParc.ativaNoMes) return null;
        const mDiaParc = String(comp.dia || '').match(/(\d{1,2})/);
        return mDiaParc ? parseInt(mDiaParc[1], 10) : 10;
    }
    const raw = String(comp.dia || '').trim();
    const matchData = raw.match(/(\d{1,2})\/(\d{1,2})/);
    if (matchData) {
        const d = parseInt(matchData[1], 10);
        const m = parseInt(matchData[2], 10) - 1;
        const ehRecorrente = ehAssinaturaRecorrenteEstrita(comp) || String(comp.frequencia || '').toLowerCase().includes('mensal');
        if (ehRecorrente || m === mesZeroIdx) return d;
        return null;
    }
    const matchDia = raw.match(/(\d{1,2})/);
    return matchDia ? parseInt(matchDia[1], 10) : null;
}

function renderCalendario() {
    const mesesNomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
    const labelMes = document.getElementById('calMesAnoLabel');
    if (labelMes) labelMes.innerText = mesesNomes[state.calMesAtual] + ' ' + state.calAnoAtual;

    const grid = document.getElementById('calendarVisualGrid');
    const list = document.getElementById('calendarioList');
    if (!grid || !list) return;

    const inputBusca = document.getElementById('calFiltroBusca');
    const termoBusca = normalizarTextoSimples(inputBusca ? inputBusca.value : '');

    const correspondeFiltro = (c) => {
        const infoParc = extrairInfoParcelaCompromisso(c, state.calMesAtual, state.calAnoAtual);
        if (infoParc.ehParcelado && !infoParc.ativaNoMes) return false;
        const ehAssinatura = !infoParc.ehParcelado && ehAssinaturaRecorrenteEstrita(c);
        const freqNorm = normalizarTextoSimples(c.frequencia || '');
        if (state.filtroCalendarioTipo === 'parcela' && !infoParc.ehParcelado) return false;
        if (state.filtroCalendarioTipo === 'assinatura' && !ehAssinatura) return false;
        if (state.filtroCalendarioTipo === 'boleto' && (ehAssinatura || infoParc.ehParcelado || freqNorm.includes('mensal'))) return false;
        if (state.filtroCalendarioTipo === 'mensal' && (ehAssinatura || infoParc.ehParcelado || !freqNorm.includes('mensal'))) return false;
        if (termoBusca) {
            const alvo = normalizarTextoSimples((c.desc || '') + ' ' + (c.frequencia || '') + ' ' + (c.dia || ''));
            if (!alvo.includes(termoBusca)) return false;
        }
        return true;
    };

    const gridHtml = [];
    const listHtml = [];

    const primeiroDia = new Date(state.calAnoAtual, state.calMesAtual, 1).getDay();
    const totalDias = new Date(state.calAnoAtual, state.calMesAtual + 1, 0).getDate();
    const hoje = new Date();

    for (let i = 0; i < primeiroDia; i++) {
        gridHtml.push('<div class="h-14 rounded-xl bg-input/40"></div>');
    }

    for (let d = 1; d <= totalDias; d++) {
        const ehHoje = d === hoje.getDate() && state.calMesAtual === hoje.getMonth() && state.calAnoAtual === hoje.getFullYear();
        const itensDoDia = state.compromissos.filter(c => correspondeFiltro(c) && extrairDiaCompromissoNoMes(c, state.calMesAtual, state.calAnoAtual) === d);
        const itemParcela = itensDoDia.find(c => extrairInfoParcelaCompromisso(c, state.calMesAtual, state.calAnoAtual).ehParcelado);
        const temAssinatura = itensDoDia.some(c => ehAssinaturaRecorrenteEstrita(c));
        const temBoleto = itensDoDia.some(c => !ehAssinaturaRecorrenteEstrita(c) && !extrairInfoParcelaCompromisso(c, state.calMesAtual, state.calAnoAtual).ehParcelado);

        let badgesHtml = '';
        if (itensDoDia.length > 0) {
            badgesHtml = '<div class="flex items-center gap-1 flex-wrap">';
            if (itemParcela) {
                const infP = extrairInfoParcelaCompromisso(itemParcela, state.calMesAtual, state.calAnoAtual);
                badgesHtml += '<span class="px-1 py-0.2 rounded bg-[#40628D] text-white text-[8px] font-mono font-bold" title="Compra Parcelada no Cartão">💳 ' + infP.parcelaNoMes + '/' + infP.totalParcelas + '</span>';
            }
            if (temAssinatura) badgesHtml += '<span class="w-2 h-2 rounded-full bg-[#706194]" title="Assinatura Recorrente"></span>';
            if (temBoleto) badgesHtml += '<span class="w-2 h-2 rounded-full bg-[#D96234]" title="Boleto / Conta"></span>';
            badgesHtml += '<span class="text-[9px] font-mono truncate max-w-full text-muted">' + escapeHtml(itensDoDia[0].desc) + '</span></div>';
        }

        gridHtml.push(`
            <div class="h-14 rounded-xl border p-1.5 flex flex-col justify-between ${ehHoje ? 'border-[#706194] bg-[#706194]/15 font-bold' : (itemParcela ? 'border-[#40628D]/60 bg-[#40628D]/5' : itensDoDia.length > 0 ? 'border-[#D96234]/50 bg-input' : 'bg-input border-subtle')}">
                <span class="text-xs font-mono">${String(d).padStart(2, '0')}</span>
                ${badgesHtml}
            </div>
        `);
    }

    let exibidos = 0;
    state.compromissos.forEach((c, idx) => {
        if (!correspondeFiltro(c)) return;
        exibidos++;
        const infoParc = extrairInfoParcelaCompromisso(c, state.calMesAtual, state.calAnoAtual);
        const ehAssinatura = !infoParc.ehParcelado && ehAssinaturaRecorrenteEstrita(c);
        const btnDarBaixa = !ehAssinatura
            ? `<button onclick="darBaixaCompromissoCalendario(${idx})" class="text-[10px] font-bold px-2.5 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-500 hover:bg-emerald-500 hover:text-white transition cursor-pointer fintech-press" title="Dar baixa nesta parcela/boleto"><i class="fa-solid fa-check"></i> Pagar</button>`
            : '';

        let pillTipo = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#D96234]/15 text-[#D96234] shrink-0">' + escapeHtml(c.frequencia || 'Boleto') + '</span>';
        let subInfo = `Vence: ${escapeHtml(c.dia)} (${escapeHtml(c.frequencia || 'Boleto')})`;

        if (infoParc.ehParcelado) {
            const faltamNoMes = Math.max(0, infoParc.totalParcelas - infoParc.parcelaNoMes + 1);
            pillTipo = `<span class="text-[9px] font-mono font-bold px-1.5 py-0.5 rounded bg-[#40628D]/20 text-[#40628D] shrink-0">💳 Parcela ${infoParc.parcelaNoMes}/${infoParc.totalParcelas} • ${escapeHtml(infoParc.cartaoVinculado)}</span>`;
            subInfo = `Vence: ${escapeHtml(c.dia)} • Retém R$ ${formatarMoedaBR(faltamNoMes * infoParc.valorParcela)} no limite (${faltamNoMes}x restantes)`;
        } else if (ehAssinatura) {
            pillTipo = '<span class="text-[9px] font-bold px-1.5 py-0.5 rounded bg-[#706194]/20 text-[#706194] shrink-0">Assinatura Recorrente</span>';
            subInfo = `Vence: ${escapeHtml(c.dia)} (Assinatura Recorrente)`;
        }

        listHtml.push(`
            <div class="flex items-center justify-between bg-input p-3 rounded-xl border text-xs ${infoParc.ehParcelado ? 'border-[#40628D]/40' : ehAssinatura ? 'border-[#706194]/40' : ''}">
                <div class="min-w-0 pr-2">
                    <div class="flex items-center gap-1.5 flex-wrap">
                        <span class="font-bold block truncate">${escapeHtml(c.desc)}</span>
                        ${pillTipo}
                    </div>
                    <span class="text-[11px] ${infoParc.ehParcelado ? 'text-[#40628D]' : ehAssinatura ? 'text-[#706194]' : 'text-[#D96234]'} font-mono">${subInfo}</span>
                </div>
                <div class="flex items-center gap-2 shrink-0">
                    <span class="font-mono font-bold maskable-value">R$ ${formatarMoedaBR(c.valor)}</span>
                    ${btnDarBaixa}
                    <button onclick="removerCompromisso(${idx})" class="text-muted hover:text-red-500 p-1.5 cursor-pointer" title="Excluir">
                        <i class="fa-solid fa-trash text-xs"></i>
                    </button>
                </div>
            </div>
        `);
    });

    grid.innerHTML = gridHtml.join('');
    list.innerHTML = exibidos > 0
        ? listHtml.join('')
        : '<p class="text-xs text-muted text-center py-6">Nenhum item encontrado para este filtro.</p>';
}

async function darBaixaCompromissoCalendario(idx) {
    const comp = state.compromissos[idx];
    if (!comp) return;
    const dataHojeBR = new Date().toLocaleDateString('pt-BR');
    const infoParc = extrairInfoParcelaCompromisso(comp, state.calMesAtual, state.calAnoAtual);

    const novaTx = {
        id: 'BOL-' + Date.now(),
        data: dataHojeBR,
        tipo: 'Despesa',
        categoria: classificarCategoriaOficial('Pgto ' + comp.desc, 'Despesa', 'Moradia'),
        descricao: infoParc.ehParcelado
            ? `Pgto Parcela ${infoParc.parcelaNoMes}/${infoParc.totalParcelas} - ${comp.desc}`
            : ('Pgto ' + comp.desc),
        valor: Number(comp.valor) || 0,
        pagamento: infoParc.ehParcelado ? infoParc.cartaoVinculado : 'Boleto Pago',
        status: 'Pago',
        membro: 'Principal'
    };

    if (infoParc.ehParcelado && infoParc.parcelaNoMes < infoParc.totalParcelas) {
        const proxParc = infoParc.parcelaNoMes + 1;
        let proxMes = state.calMesAtual + 2;
        let proxAno = state.calAnoAtual;
        if (proxMes > 12) { proxMes = 1; proxAno++; }
        comp.parcela_atual = proxParc;
        comp.mes_ref = proxMes;
        comp.ano_ref = proxAno;
        comp.frequencia = `Parcelado ${proxParc}/${infoParc.totalParcelas} (${String(proxMes).padStart(2, '0')}/${proxAno}) • ${infoParc.cartaoVinculado}`;
    } else {
        state.compromissos.splice(idx, 1);
    }

    state.transacoes.unshift(novaTx);
    salvarBancoLocal();
    triggerRefresh();
    mostrarToast(`Baixa registrada: ${comp.desc}`, 'ok');

    if (estaEmModoNuvem()) {
        // Usa acao 'pagar_boleto' diretamente (suportado em processarRequisicaoFrontend do GAS)
        await enviarPostServidor({
            origem: 'frontend',
            acao: 'pagar_boleto',
            descricao: comp.desc,
            valor: comp.valor
        });
    }
}

function mudarMesCalendario(delta) {
    state.calMesAtual += delta;
    if (state.calMesAtual > 11) {
        state.calMesAtual = 0;
        state.calAnoAtual++;
    } else if (state.calMesAtual < 0) {
        state.calMesAtual = 11;
        state.calAnoAtual--;
    }
    renderCalendario();
}

async function adicionarCompromisso() {
    const desc = (document.getElementById('calcDesc')?.value || '').trim();
    const val = parseFloat(document.getElementById('calcValor')?.value) || 0;
    const dia = (document.getElementById('calcDia')?.value || '').trim() || 'Dia 10';
    const freqSelect = document.getElementById('calcFreq')?.value || 'Boleto';
    const chkAssinatura = document.getElementById('calcAssinatura');

    if (!desc || val <= 0) {
        mostrarToast('Preencha a descrição e um valor maior que zero.', 'warn');
        return;
    }

    if (freqSelect === 'Parcelado') {
        const pAtual = Math.max(1, parseInt(document.getElementById('calcParcelaAtual')?.value || '1', 10) || 1);
        const pTotal = Math.max(2, parseInt(document.getElementById('calcTotalParcelas')?.value || '2', 10) || 2);
        const cardNome = document.getElementById('calcCartaoParcela')?.value || 'Cartão de Crédito';
        const mesStr = String(state.calMesAtual + 1).padStart(2, '0');
        const anoStr = String(state.calAnoAtual);
        const freqParc = `Parcelado ${Math.min(pAtual, pTotal)}/${pTotal} (${mesStr}/${anoStr}) • ${cardNome}`;

        state.compromissos.push({
            desc,
            valor: val,
            dia,
            frequencia: freqParc,
            assinatura: false,
            parcelado: true,
            parcela_atual: Math.min(pAtual, pTotal),
            total_parcelas: pTotal,
            mes_ref: state.calMesAtual + 1,
            ano_ref: state.calAnoAtual,
            cartao: cardNome
        });
        salvarBancoLocal();
        triggerRefresh();
        mostrarToast(`Compra parcelada "${desc}" agendada!`, 'ok');

        await enviarPostServidor({
            origem: 'frontend',
            acao: 'nova_operacao',
            dados: {
                acao: 'recorrente',
                descricao: desc,
                valor: val,
                dia_vencimento: dia,
                frequencia: freqParc,
                assinatura: false
            }
        });
        document.getElementById('calcDesc').value = '';
        document.getElementById('calcValor').value = '';
        return;
    }

    const ehAssinatura = (chkAssinatura ? chkAssinatura.checked : false) || freqSelect === 'Assinatura Recorrente';
    const freq = ehAssinatura ? 'Assinatura Recorrente' : freqSelect;

    state.compromissos.push({ desc, valor: val, dia, frequencia: freq, assinatura: ehAssinatura });
    salvarBancoLocal();
    triggerRefresh();
    mostrarToast(`"${desc}" adicionado ao calendário!`, 'ok');

    await enviarPostServidor({
        origem: 'frontend',
        acao: 'nova_operacao',
        dados: {
            acao: 'recorrente',
            descricao: desc,
            valor: val,
            dia_vencimento: dia,
            frequencia: freq,
            assinatura: ehAssinatura
        }
    });
    document.getElementById('calcDesc').value = '';
    document.getElementById('calcValor').value = '';
    if (chkAssinatura) chkAssinatura.checked = false;
}

function removerCompromisso(idx) {
    state.compromissos.splice(idx, 1);
    salvarBancoLocal();
    triggerRefresh();
    mostrarToast('Compromisso removido.', 'ok');
}

    Object.assign(F, { filtrarCalendarioTipo, alternarCamposParceladoCalendario, extrairDiaCompromissoNoMes, renderCalendario, darBaixaCompromissoCalendario, mudarMesCalendario, adicionarCompromisso, removerCompromisso });
})(window.FinOps = window.FinOps || {});
