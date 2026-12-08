(function (F) {
    'use strict';
    const { state, salvarBancoLocal, escapeHtml, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — COFRE DE GARANTIAS (RECEIPT VAULT)
// ============================================================================


function renderGarantias() {
    const grid = document.getElementById('garantiasGrid');
    if (!grid) return;

    if (state.garantias.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full bg-panel border rounded-3xl p-10 text-center space-y-3">
                <div class="w-14 h-14 rounded-2xl bg-[#D96234]/12 text-[#D96234] flex items-center justify-center mx-auto text-2xl">
                    <i class="fa-solid fa-shield-halved"></i>
                </div>
                <p class="text-sm font-extrabold">Cofre de Garantias Vazio</p>
                <p class="text-xs text-muted max-w-sm mx-auto">Tire fotos de notas fiscais de eletrodomésticos e eletrônicos para registrar suas garantias automaticamente.</p>
            </div>
        `;
        return;
    }

    const cardsHtml = state.garantias.map((g, idx) => `
            <div class="bg-panel border rounded-3xl p-5 shadow-sm flex flex-col justify-between space-y-3 fintech-kpi-card">
                <div class="flex items-start justify-between gap-2">
                    <div>
                        <span class="text-[10px] uppercase font-bold text-emerald-500 bg-emerald-500/10 px-2.5 py-0.5 rounded-md">${escapeHtml(g.status || 'Vigente')}</span>
                        <h3 class="text-base font-extrabold mt-1">${escapeHtml(g.produto)}</h3>
                        <span class="text-xs text-muted font-mono">${escapeHtml(g.loja)} • Comprado: ${escapeHtml(g.data_compra)}</span>
                    </div>
                    <button onclick="removerGarantia(${idx})" class="text-muted hover:text-red-500 p-1.5 rounded-lg cursor-pointer transition" title="Remover garantia">
                        <i class="fa-solid fa-trash text-xs"></i>
                    </button>
                </div>
                <div class="p-3 bg-input rounded-xl border text-xs font-mono space-y-1">
                    <div class="flex justify-between">
                        <span class="text-muted">Prazo:</span>
                        <strong>${escapeHtml(g.prazo)}</strong>
                    </div>
                    <div class="flex justify-between">
                        <span class="text-muted">Vencimento:</span>
                        <strong class="text-[#D96234]">${escapeHtml(g.vencimento || '12 meses')}</strong>
                    </div>
                </div>
            </div>
        `);
    grid.innerHTML = cardsHtml.join('');
}

function removerGarantia(idx) {
    state.garantias.splice(idx, 1);
    salvarBancoLocal();
    renderGarantias();
    mostrarToast('Garantia removida do cofre.', 'ok');
}

    Object.assign(F, { renderGarantias, removerGarantia });
})(window.FinOps = window.FinOps || {});
