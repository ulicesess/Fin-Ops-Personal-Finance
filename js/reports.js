(function (F) {
    'use strict';
    const { CHART_PALETTE, state, formatarMoedaBR, obterCorTextoGrafico, obterCorGradeGrafico } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — RELATÓRIOS MENSAIS & ANUAIS (CHART.JS)
// ============================================================================


function atualizarRelatorios() {
    const selMes = document.getElementById('selectMes');
    const selAno = document.getElementById('selectAno');
    if (!selMes || !selAno) return;

    const mesSel = selMes.value;
    const anoSel = selAno.value;
    let gastoMes = 0, entradaMes = 0, gastoAno = 0;
    const gastosPorMes = new Array(12).fill(0);
    const catsMes = {};

    state.transacoes.forEach(t => {
        const p = String(t.data || '').split('/');
        if (p.length !== 3) return;
        const m = p[1], a = p[2], val = Number(t.valor) || 0;
        if (a === anoSel) {
            if (t.tipo === 'Despesa') {
                gastoAno += val;
                const idx = parseInt(m, 10) - 1;
                if (idx >= 0 && idx < 12) gastosPorMes[idx] += val;
            }
            if (m === mesSel) {
                if (t.tipo === 'Despesa') {
                    gastoMes += val;
                    catsMes[t.categoria || 'Alimentação'] = (catsMes[t.categoria || 'Alimentação'] || 0) + val;
                } else {
                    entradaMes += val;
                }
            }
        }
    });

    const elMes = document.getElementById('relGastoMes');
    const elAno = document.getElementById('relGastoAno');
    const elBal = document.getElementById('relBalancoMes');
    if (elMes) elMes.innerText = 'R$ ' + formatarMoedaBR(gastoMes);
    if (elAno) elAno.innerText = 'R$ ' + formatarMoedaBR(gastoAno);
    if (elBal) {
        const bal = entradaMes - gastoMes;
        elBal.innerText = 'R$ ' + formatarMoedaBR(bal);
        elBal.className = 'text-2xl font-extrabold font-mono mt-1 maskable-value ' + (bal >= 0 ? 'text-emerald-500' : 'text-red-500');
    }

    if (typeof Chart === 'undefined') return;

    const ctxAno = document.getElementById('anoBarChart');
    if (ctxAno) {
        if (state.charts.ano) state.charts.ano.destroy();
        state.charts.ano = new Chart(ctxAno.getContext('2d'), {
            type: 'bar',
            data: {
                labels: ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
                datasets: [{ label: 'Saídas (R$)', data: gastosPorMes, backgroundColor: '#D96234', borderRadius: 8 }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: { legend: { display: false } },
                scales: {
                    y: { ticks: { color: obterCorTextoGrafico() }, grid: { color: obterCorGradeGrafico() } },
                    x: { ticks: { color: obterCorTextoGrafico() }, grid: { display: false } }
                }
            }
        });
    }

    const ctxMes = document.getElementById('mesDoughnutChart');
    if (ctxMes) {
        if (state.charts.mes) state.charts.mes.destroy();
        const lbs = Object.keys(catsMes);
        state.charts.mes = new Chart(ctxMes.getContext('2d'), {
            type: 'doughnut',
            data: {
                labels: lbs.length ? lbs : ['Sem dados'],
                datasets: [{
                    data: lbs.length ? Object.values(catsMes) : [1],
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
}

    Object.assign(F, { atualizarRelatorios });
})(window.FinOps = window.FinOps || {});
