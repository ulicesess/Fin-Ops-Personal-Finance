(function (F) {
    'use strict';
    const { CHART_PALETTE, state, obterMetaMensal, renderCaixinhas, renderCartoes, simularImpactoCompra, renderCalendario, renderGarantias, atualizarCentralAlertasUI, normalizarTextoSimples, detectarTipoSemantico, classificarCategoriaOficial, ehGastoSuperfluo, ehAssinaturaRecorrenteEstrita, formatarMoedaBR, obterCorTextoGrafico, obterCorGradeGrafico, escapeHtml, escapeJsAttr } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — DASHBOARD, BURN RATE, ZERO-SPEND, ANOMALIA E GRÁFICOS
// ============================================================================


let _mudarAbaHook = null;

function registerDashboardHooks({ mudarAba }) {
    _mudarAbaHook = mudarAba;
}

function alterarFiltroMembro(val) {
    state.filtroMembroAtual = val;
    // Sincroniza selects desktop e mobile (sheet)
    const selDesktop = document.getElementById('selectFiltroMembro');
    const selMobile = document.getElementById('selectFiltroMembroMobile');
    if (selDesktop && selDesktop.value !== val) selDesktop.value = val;
    if (selMobile && selMobile.value !== val) selMobile.value = val;
    atualizarTudo();
}

let _buscaDebounceTimer = null;
function filtrarListaTransacoes(tipo, termo) {
    if (tipo === 'entradas') state.buscaEntradas = normalizarTextoSimples(termo);
    else state.buscaSaidas = normalizarTextoSimples(termo);
    clearTimeout(_buscaDebounceTimer);
    _buscaDebounceTimer = setTimeout(() => atualizarTudo(), 140);
}

function atualizarTudo() {
    const txFiltradas = state.transacoes.filter(t => {
        if (state.filtroMembroAtual === 'todos') return true;
        const mNorm = String(t.membro || '').toLowerCase();
        if (state.filtroMembroAtual === 'principal') {
            return mNorm === 'principal' || mNorm === 'ulisses' || mNorm === 'eu' || !mNorm;
        }
        return mNorm.indexOf('familia') !== -1 || mNorm.indexOf('esposa') !== -1 || mNorm.indexOf('conjuge') !== -1;
    });

    let entradas = 0, saidas = 0, saidasMesAtual = 0, creditoMes = 0;
    let saidasDebitoPixTotal = 0;
    let gastosEssenciaisMes = 0, gastosSuperfluosMes = 0;

    const homeList = document.getElementById('homeRecentList');
    const entradasList = document.getElementById('entradasList');
    const saidasList = document.getElementById('saidasList');

    // Batch DOM buffers (O(n) — evita re-parse O(n²) com innerHTML += em loop!)
    const homeItemsHtml = [];
    const entradasItemsHtml = [];
    const saidasItemsHtml = [];

    const catsSaida = {};
    const catsEntrada = {};
    let countEntradas = 0;
    let countSaidas = 0;

    const mesAtual = String(new Date().getMonth() + 1).padStart(2, '0');
    const anoAtual = String(new Date().getFullYear());

    txFiltradas.forEach((t, idx) => {
        const val = Number(t.valor) || 0;
        t.tipo = detectarTipoSemantico(t.descricao, t.tipo, t.categoria);
        t.categoria = classificarCategoriaOficial(t.descricao, t.tipo, t.categoria);

        const metodoNorm = normalizarTextoSimples(t.pagamento || 'PIX');
        const ehDebito = metodoNorm.includes('debito');
        const ehCartaoCredito = !ehDebito && (metodoNorm.includes('cartao') || metodoNorm.includes('credito'));
        const superfluo = ehGastoSuperfluo(t);

        const badgeNatureza = t.tipo === 'Despesa'
            ? (superfluo
                ? '<span class="text-[9px] px-1.5 py-0.5 rounded bg-[#D96234]/15 text-[#D96234] font-bold ml-1">Supérfluo</span>'
                : '<span class="text-[9px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-500 font-bold ml-1">Essencial</span>')
            : '';

        const idSafe = escapeJsAttr(t.id || t.descricao);
        const textoBusca = normalizarTextoSimples(`${t.descricao} ${t.categoria} ${t.pagamento} ${t.data} ${t.membro || ''}`);

        const htmlItem = `
            <div class="flex items-center justify-between bg-input p-3.5 rounded-2xl border text-xs hover:border-[#D96234]/40 transition">
                <div class="flex items-center gap-3 min-w-0 pr-3">
                    <div class="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${t.tipo === 'Receita' ? 'bg-[#333F2F] text-[#F6EFE4]' : 'bg-[#D96234]/15 text-[#D96234]'}">
                        <i class="fa-solid ${t.tipo === 'Receita' ? 'fa-arrow-trend-up' : 'fa-arrow-trend-down'}"></i>
                    </div>
                    <div class="min-w-0">
                        <div class="flex items-center gap-1 flex-wrap">
                            <span class="font-bold block truncate">${escapeHtml(t.descricao)}</span>
                            ${badgeNatureza}
                        </div>
                        <span class="text-[11px] text-muted">${escapeHtml(t.data)} • <strong class="text-brand-orange">${escapeHtml(t.categoria)}</strong> • ${escapeHtml(t.pagamento || 'PIX')}${t.membro ? ' • ' + escapeHtml(t.membro) : ''}</span>
                    </div>
                </div>
                <div class="flex items-center gap-2.5 shrink-0">
                    <span class="font-mono font-bold maskable-value ${t.tipo === 'Receita' ? 'text-emerald-500' : 'text-[#D96234]'}">
                        ${t.tipo === 'Receita' ? '+' : '-'} R$ ${formatarMoedaBR(val)}
                    </span>
                    <button onclick="removerTransacaoServidor('${idSafe}', ${idx})" class="text-muted hover:text-red-500 transition cursor-pointer p-1.5 rounded-lg" title="Excluir">
                        <i class="fa-solid fa-trash"></i>
                    </button>
                </div>
            </div>
        `;

        if (t.tipo === 'Receita') {
            entradas += val;
            catsEntrada[t.categoria] = (catsEntrada[t.categoria] || 0) + val;
            countEntradas++;
            if (!state.buscaEntradas || textoBusca.includes(state.buscaEntradas)) {
                entradasItemsHtml.push(htmlItem);
            }
        } else {
            saidas += val;
            if (!ehCartaoCredito) {
                saidasDebitoPixTotal += val;
            }

            const partesData = String(t.data || '').split('/');
            const ehMesCorrente = (partesData.length === 3 && partesData[1] === mesAtual && partesData[2] === anoAtual) || partesData.length !== 3;
            if (ehMesCorrente) {
                saidasMesAtual += val;
                if (ehCartaoCredito) creditoMes += val;
                if (superfluo) gastosSuperfluosMes += val;
                else gastosEssenciaisMes += val;
            }
            catsSaida[t.categoria] = (catsSaida[t.categoria] || 0) + val;
            countSaidas++;
            if (!state.buscaSaidas || textoBusca.includes(state.buscaSaidas)) {
                saidasItemsHtml.push(htmlItem);
            }
        }

        if (idx < 6) homeItemsHtml.push(htmlItem);
    });

    if (homeList) {
        homeList.innerHTML = homeItemsHtml.length > 0
            ? homeItemsHtml.join('')
            : '<p class="text-xs text-muted text-center py-12">Nenhuma transação registrada ainda. Toque em <strong>Lançar IA</strong> para começar!</p>';
    }
    if (entradasList) {
        entradasList.innerHTML = entradasItemsHtml.length > 0
            ? entradasItemsHtml.join('')
            : '<p class="text-xs text-muted text-center py-10">Nenhuma entrada encontrada.</p>';
    }
    if (saidasList) {
        saidasList.innerHTML = saidasItemsHtml.length > 0
            ? saidasItemsHtml.join('')
            : '<p class="text-xs text-muted text-center py-10">Nenhuma saída encontrada.</p>';
    }

    let baseContasDebito = 0;
    (state.contasCartoes || []).forEach(c => {
        if (normalizarTextoSimples(c.tipo).includes('debito')) {
            const lim = Number(c.limite_total) || 0;
            const sld = Number(c.saldo_atual) || 0;
            baseContasDebito += (lim > 0 ? lim : sld);
        }
    });

    const totalEntradasEBaseDebito = entradas + baseContasDebito;
    const disponivelAposDebito = totalEntradasEBaseDebito - saidasDebitoPixTotal;
    const somaCaixinhas = (state.caixinhas || []).reduce((acc, c) => acc + (Number(c.saldo_atual) || 0), 0);

    const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.innerText = txt; };
    setTxt('homeSaldoTotal', 'R$ ' + formatarMoedaBR(disponivelAposDebito));
    setTxt('homeTotalEntradas', 'R$ ' + formatarMoedaBR(totalEntradasEBaseDebito));
    setTxt('homeGastoDebito', 'R$ ' + formatarMoedaBR(saidasDebitoPixTotal));
    setTxt('homeDisponivelDebito', 'R$ ' + formatarMoedaBR(disponivelAposDebito));
    setTxt('homeTotalSaidas', 'R$ ' + formatarMoedaBR(saidas));
    setTxt('homeTotalCaixinhas', 'R$ ' + formatarMoedaBR(somaCaixinhas));

    setTxt('entradasKpiTotal', 'R$ ' + formatarMoedaBR(entradas));
    setTxt('entradasKpiQtd', String(countEntradas));
    setTxt('entradasKpiMedia', 'R$ ' + formatarMoedaBR(countEntradas > 0 ? entradas / countEntradas : 0));

    setTxt('saidasKpiTotal', 'R$ ' + formatarMoedaBR(saidas));
    setTxt('saidasKpiQtd', String(countSaidas));
    setTxt('saidasKpiMedia', 'R$ ' + formatarMoedaBR(countSaidas > 0 ? saidas / countSaidas : 0));

    // Recursos avançados
    calcularBurnRate(saidasMesAtual, gastosEssenciaisMes, gastosSuperfluosMes);
    detectarAnomaliaFinanceira(catsSaida, saidas);
    calcularZeroSpendStreak(txFiltradas);
    detectarAssinaturasZumbis();

    // Gráficos e Abas
    renderHomeChart(catsSaida);
    renderEntradasSaidasCharts(catsEntrada, catsSaida);
    renderCaixinhas();
    renderCartoes(creditoMes, saidasDebitoPixTotal, entradas);
    renderCalendario();
    renderGarantias();
    atualizarCentralAlertasUI(saidasMesAtual);
    simularImpactoCompra();
}

function calcularBurnRate(saidasMesAtual, essenciaisMes = 0, superfluosMes = 0) {
    const hoje = new Date();
    const ultimoDia = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate();
    const diaAtual = hoje.getDate();
    const diasRestantes = Math.max(1, ultimoDia - diaAtual);
    const metaSalva = obterMetaMensal();

    const elValor = document.getElementById('burnRateValor');
    const elDias = document.getElementById('burnRateDiasRestantes');
    const elStatus = document.getElementById('burnRateRitmoStatus');
    const elBar = document.getElementById('burnRateBar');
    const elBreakdown = document.getElementById('burnRateBreakdownTexto');

    if (elBreakdown) {
        elBreakdown.innerHTML =
            '<span>Essenciais: <strong class="maskable-value">R$ ' + formatarMoedaBR(essenciaisMes) + '</strong></span>' +
            '<span>Supérfluos: <strong class="text-[#D96234] maskable-value">R$ ' + formatarMoedaBR(superfluosMes) + '</strong></span>';
    }

    if (!metaSalva || metaSalva <= 0) {
        if (elValor) {
            elValor.className = 'text-sm sm:text-base font-bold text-[#D96234] mt-1 leading-snug';
            elValor.innerText = 'Configure sua meta nas configurações';
        }
        if (elDias) elDias.innerText = 'Meta Mensal: R$ 0,00';
        if (elStatus) {
            elStatus.innerText = 'Configurar Meta';
            elStatus.className = 'font-bold text-muted cursor-pointer underline';
            elStatus.onclick = () => _mudarAbaHook && _mudarAbaHook('config');
        }
        if (elBar) {
            elBar.style.width = '0%';
            elBar.className = 'bg-emerald-500 h-full rounded-full';
        }
        return;
    }

    const saldoRestanteMeta = metaSalva - saidasMesAtual;
    const orcamentoDiario = saldoRestanteMeta / diasRestantes;
    const pctConsumido = Math.min(100, Math.max(0, (saidasMesAtual / metaSalva) * 100));

    if (elValor) {
        elValor.className = 'text-2xl font-extrabold font-mono mt-1 maskable-value ' + (orcamentoDiario >= 0 ? 'text-emerald-500' : 'text-red-500');
        elValor.innerHTML = 'R$ ' + formatarMoedaBR(Math.max(0, orcamentoDiario)) + ' <span class="text-xs text-muted font-normal">/ dia livre</span>';
    }
    if (elDias) {
        elDias.innerText = 'Faltam ' + diasRestantes + ' dias • Meta R$ ' + formatarMoedaBR(metaSalva);
    }

    if (saldoRestanteMeta > 0 && pctConsumido < 75) {
        if (elStatus) { elStatus.innerText = 'Dentro da Meta'; elStatus.className = 'font-bold text-emerald-500'; elStatus.onclick = null; }
        if (elBar) { elBar.style.width = pctConsumido.toFixed(0) + '%'; elBar.className = 'bg-emerald-500 h-full rounded-full transition-all duration-500'; }
    } else if (saldoRestanteMeta > 0) {
        if (elStatus) { elStatus.innerText = 'Atenção aos Supérfluos'; elStatus.className = 'font-bold text-[#D96234]'; elStatus.onclick = null; }
        if (elBar) { elBar.style.width = pctConsumido.toFixed(0) + '%'; elBar.className = 'bg-[#D96234] h-full rounded-full transition-all duration-500'; }
    } else {
        if (elStatus) { elStatus.innerText = 'Meta Excedida'; elStatus.className = 'font-bold text-red-500'; elStatus.onclick = null; }
        if (elBar) { elBar.style.width = '100%'; elBar.className = 'bg-red-500 h-full rounded-full transition-all duration-500'; }
    }
}

function detectarAnomaliaFinanceira(catsSaida, totalSaidas) {
    const banner = document.getElementById('bannerAnomalia');
    const texto = document.getElementById('textoAnomalia');
    if (!banner || !texto) return;

    if (totalSaidas <= 100) {
        banner.classList.add('hidden');
        return;
    }

    let maiorCat = '';
    let maiorValor = 0;
    Object.keys(catsSaida).forEach(cat => {
        if (catsSaida[cat] > maiorValor) {
            maiorValor = catsSaida[cat];
            maiorCat = cat;
        }
    });

    const pct = (maiorValor / totalSaidas) * 100;
    if (pct >= 35 && maiorValor > 200) {
        banner.classList.remove('hidden');
        texto.innerText = 'Atenção: ' + maiorCat + ' já consumiu R$ ' + formatarMoedaBR(maiorValor) + ' (' + pct.toFixed(0) + '% de todas as despesas do mês). Considere pausar novos gastos nesta categoria.';
    } else {
        banner.classList.add('hidden');
    }
}

function calcularZeroSpendStreak(listaTx) {
    const elDias = document.getElementById('zeroSpendStreakDias');
    const elBadge = document.getElementById('zeroSpendBadgeTexto');
    if (!elDias) return;

    const hoje = new Date();
    const diaHoje = hoje.getDate();
    const mesAtualStr = String(hoje.getMonth() + 1).padStart(2, '0');
    const anoAtualStr = String(hoje.getFullYear());

    const diasComGastoSuperfluo = new Set();
    const diasComContaOuEssencial = new Set();

    (listaTx || []).forEach(t => {
        if (t.tipo !== 'Despesa') return;
        const dataStr = String(t.data || '').trim();
        let diaTx = null, mesTx = '', anoTx = '';
        const partesBR = dataStr.split('/');
        if (partesBR.length === 3) {
            diaTx = parseInt(partesBR[0], 10);
            mesTx = partesBR[1].padStart(2, '0');
            anoTx = partesBR[2];
        } else {
            const partesISO = dataStr.split('-');
            if (partesISO.length === 3) {
                anoTx = partesISO[0];
                mesTx = partesISO[1].padStart(2, '0');
                diaTx = parseInt(partesISO[2], 10);
            }
        }
        if (mesTx === mesAtualStr && anoTx === anoAtualStr && diaTx >= 1 && diaTx <= diaHoje) {
            if (ehGastoSuperfluo(t)) diasComGastoSuperfluo.add(diaTx);
            else diasComContaOuEssencial.add(diaTx);
        }
    });

    let diasInvictos = 0;
    for (let d = 1; d <= diaHoje; d++) {
        if (!diasComGastoSuperfluo.has(d)) diasInvictos++;
    }

    const hojeTemSuperfluo = diasComGastoSuperfluo.has(diaHoje);
    const hojeTemConta = diasComContaOuEssencial.has(diaHoje);
    elDias.innerText = diasInvictos + (diasInvictos === 1 ? ' Dia Invicto' : ' Dias Invictos');

    if (elBadge) {
        if (hojeTemSuperfluo) {
            elBadge.innerText = 'Hoje houve gasto supérfluo/lazer (contas essenciais não descontam dias).';
        } else if (hojeTemConta) {
            elBadge.innerText = 'Hoje você pagou apenas contas/essenciais — seu Dia Zero Spend segue intacto! 🛡️';
        } else {
            elBadge.innerText = 'De 1 até hoje (dia ' + diaHoje + '), ' + diasInvictos + ' dia(s) sem gastos supérfluos!';
        }
    }
}

function detectarAssinaturasZumbis() {
    const impactoEl = document.getElementById('zumbiImpactoAnual');
    const qtdEl = document.getElementById('zumbiQtdTexto');
    if (!impactoEl) return;

    const assinaturas = state.compromissos.filter(r => ehAssinaturaRecorrenteEstrita(r));
    let somaMensal = 0;
    assinaturas.forEach(a => { somaMensal += Number(a.valor) || 0; });

    impactoEl.innerHTML = '<span class="maskable-value">R$ ' + formatarMoedaBR(somaMensal) + '</span> <span class="text-xs text-muted font-normal">/ mês</span>';
    if (qtdEl) {
        qtdEl.innerText = assinaturas.length + ' assinatura(s) recorrente(s) ativa(s) • Boletos comuns excluídos';
    }
}

function renderHomeChart(cats) {
    const ctx = document.getElementById('homeCategoryChart');
    if (!ctx || typeof Chart === 'undefined') return;
    if (state.charts.home) state.charts.home.destroy();

    const labels = Object.keys(cats);
    const values = Object.values(cats);
    state.charts.home = new Chart(ctx.getContext('2d'), {
        type: 'doughnut',
        data: {
            labels: labels.length ? labels : ['Sem Despesas'],
            datasets: [{
                data: values.length ? values : [1],
                backgroundColor: CHART_PALETTE,
                borderWidth: 0,
                hoverBorderWidth: 0
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '72%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: { color: obterCorTextoGrafico(), font: { size: 10 }, boxWidth: 10 }
                }
            }
        }
    });
}

function renderEntradasSaidasCharts(catsEntrada, catsSaida) {
    if (typeof Chart === 'undefined') return;

    const ctxIn = document.getElementById('entradasChartCanvas');
    if (ctxIn) {
        if (state.charts.entradas) state.charts.entradas.destroy();
        const labelsIn = Object.keys(catsEntrada);
        const dataIn = Object.values(catsEntrada);
        state.charts.entradas = new Chart(ctxIn.getContext('2d'), {
            type: 'bar',
            data: {
                labels: labelsIn.length ? labelsIn : ['Sem Entradas'],
                datasets: [{
                    label: 'Entradas (R$)',
                    data: dataIn.length ? dataIn : [0],
                    backgroundColor: '#333F2F',
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { ticks: { color: obterCorTextoGrafico() }, grid: { color: obterCorGradeGrafico() } },
                    x: { ticks: { color: obterCorTextoGrafico(), font: { size: 10 } }, grid: { display: false } }
                }
            }
        });
    }

    const ctxOut = document.getElementById('saidasChartCanvas');
    if (ctxOut) {
        if (state.charts.saidas) state.charts.saidas.destroy();
        const labelsOut = Object.keys(catsSaida);
        const dataOut = Object.values(catsSaida);
        state.charts.saidas = new Chart(ctxOut.getContext('2d'), {
            type: 'bar',
            data: {
                labels: labelsOut.length ? labelsOut : ['Sem Saídas'],
                datasets: [{
                    label: 'Saídas (R$)',
                    data: dataOut.length ? dataOut : [0],
                    backgroundColor: CHART_PALETTE,
                    borderRadius: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { ticks: { color: obterCorTextoGrafico() }, grid: { color: obterCorGradeGrafico() } },
                    x: { ticks: { color: obterCorTextoGrafico(), font: { size: 10 } }, grid: { display: false } }
                }
            }
        });
    }
}

    Object.assign(F, { registerDashboardHooks, alterarFiltroMembro, filtrarListaTransacoes, atualizarTudo, calcularBurnRate, detectarAnomaliaFinanceira, calcularZeroSpendStreak, detectarAssinaturasZumbis, renderHomeChart, renderEntradasSaidasCharts });
})(window.FinOps = window.FinOps || {});
