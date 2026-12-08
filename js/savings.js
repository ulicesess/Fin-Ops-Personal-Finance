(function (F) {
    'use strict';
    const { state, salvarBancoLocal, triggerRefresh, enviarPostServidor, formatarMoedaBR, escapeHtml, escapeJsAttr, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — CAIXINHAS & METAS FINANCEIRAS
// ============================================================================


function renderCaixinhas() {
    const grid = document.getElementById('caixinhasGrid');
    if (!grid) return;

    let somaSaldo = 0;
    let somaAlvo = 0;

    const elAcum = document.getElementById('caixinhasTotalAcumulado');
    const elAlvo = document.getElementById('caixinhasTotalAlvo');
    const elQtd = document.getElementById('caixinhasQtdAtivas');

    if (state.caixinhas.length === 0) {
        grid.innerHTML = `
            <div class="col-span-full bg-panel border rounded-3xl p-10 text-center space-y-3">
                <div class="w-14 h-14 rounded-2xl bg-[#D96234]/12 text-[#D96234] flex items-center justify-center mx-auto text-2xl">
                    <i class="fa-solid fa-piggy-bank"></i>
                </div>
                <p class="text-sm font-extrabold">Nenhuma Caixinha criada</p>
                <p class="text-xs text-muted max-w-sm mx-auto">Crie sua primeira meta financeira (ex: Reserva de Emergência, Viagem) clicando em "Nova Meta / Aporte".</p>
            </div>
        `;
        if (elAcum) elAcum.innerText = 'R$ 0,00';
        if (elAlvo) elAlvo.innerText = 'R$ 0,00';
        if (elQtd) elQtd.innerText = '0';
        return;
    }

    const cardsHtml = [];
    state.caixinhas.forEach((cx, idx) => {
        const sld = Number(cx.saldo_atual) || 0;
        const alv = Number(cx.valor_alvo) || 0;
        somaSaldo += sld;
        somaAlvo += alv;
        const pct = alv > 0 ? (sld / alv) * 100 : 100;
        const escAttr = escapeJsAttr(cx.nome_meta);
        const escPrazo = escapeJsAttr(cx.prazo || 'Dez/2026');

        cardsHtml.push(`
            <div class="bg-panel border rounded-3xl p-6 shadow-sm flex flex-col justify-between space-y-5 fintech-kpi-card">
                <div class="space-y-2">
                    <div class="flex items-start justify-between gap-2">
                        <div>
                            <h3 class="text-base font-extrabold">${escapeHtml(cx.nome_meta)}</h3>
                            <span class="text-[11px] font-mono text-muted">Prazo: ${escapeHtml(cx.prazo || 'Livre')}</span>
                        </div>
                        <button onclick="excluirCaixinha('${escAttr}', ${idx})" class="text-muted hover:text-red-500 p-1.5 rounded-lg transition cursor-pointer" title="Excluir caixinha">
                            <i class="fa-solid fa-trash text-xs"></i>
                        </button>
                    </div>
                    <div class="pt-2">
                        <span class="text-xs text-muted block">Acumulado</span>
                        <div class="flex items-baseline justify-between mt-0.5 gap-2">
                            <span class="text-2xl font-extrabold font-mono text-emerald-500 maskable-value">R$ ${formatarMoedaBR(sld)}</span>
                            <span class="text-xs font-mono text-muted maskable-value">Meta: R$ ${formatarMoedaBR(alv)}</span>
                        </div>
                    </div>
                </div>

                <div class="space-y-1.5">
                    <div class="flex justify-between text-xs font-mono">
                        <span class="text-muted">Progresso</span>
                        <span class="font-bold text-[#D96234]">${pct.toFixed(1)}%</span>
                    </div>
                    <div class="w-full h-2.5 bg-input rounded-full overflow-hidden border">
                        <div class="bg-[#D96234] h-full rounded-full transition-all duration-500" style="width: ${Math.min(100, pct)}%"></div>
                    </div>
                </div>

                <div class="grid grid-cols-2 gap-2.5 pt-1">
                    <button onclick="abrirModalCaixinha('${escAttr}', 'aporte', ${alv}, '${escPrazo}')" class="bg-[#333F2F] hover:opacity-90 text-[#F6EFE4] font-bold text-xs py-2.5 rounded-xl cursor-pointer fintech-press">
                        <i class="fa-solid fa-plus mr-1"></i> Guardar
                    </button>
                    <button onclick="abrirModalCaixinha('${escAttr}', 'resgate', ${alv}, '${escPrazo}')" class="bg-[#D96234]/15 hover:bg-[#D96234] text-[#D96234] hover:text-white font-bold text-xs py-2.5 rounded-xl transition cursor-pointer fintech-press">
                        <i class="fa-solid fa-minus mr-1"></i> Retirar
                    </button>
                </div>
            </div>
        `);
    });

    grid.innerHTML = cardsHtml.join('');

    if (elAcum) elAcum.innerText = 'R$ ' + formatarMoedaBR(somaSaldo);
    if (elAlvo) elAlvo.innerText = 'R$ ' + formatarMoedaBR(somaAlvo);
    if (elQtd) elQtd.innerText = String(state.caixinhas.length);
}

function abrirModalCaixinha(nome = '', op = 'aporte', alvo = '', prazo = '') {
    const inpMeta = document.getElementById('inputCaixinhaMeta');
    const selOp = document.getElementById('selectCaixinhaOperacao');
    const inpVal = document.getElementById('inputCaixinhaValor');
    const inpAlvo = document.getElementById('inputCaixinhaAlvo');
    const inpPrazo = document.getElementById('inputCaixinhaPrazo');

    if (inpMeta) inpMeta.value = nome;
    if (selOp) selOp.value = op;
    if (inpVal) inpVal.value = '';
    if (inpAlvo) inpAlvo.value = alvo || '';
    if (inpPrazo) inpPrazo.value = prazo || 'Dez/2026';

    const m = document.getElementById('modalCaixinha');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
}

function fecharModalCaixinha() {
    const m = document.getElementById('modalCaixinha');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
}

async function confirmarMovimentacaoCaixinha() {
    const meta = (document.getElementById('inputCaixinhaMeta')?.value || '').trim();
    const op = document.getElementById('selectCaixinhaOperacao')?.value || 'aporte';
    const val = parseFloat(document.getElementById('inputCaixinhaValor')?.value) || 0;
    const alvo = parseFloat(document.getElementById('inputCaixinhaAlvo')?.value) || 1000;
    const prazo = (document.getElementById('inputCaixinhaPrazo')?.value || '').trim() || 'Dez/2026';

    if (!meta) {
        mostrarToast('Informe o nome da caixinha.', 'warn');
        return;
    }
    const finalVal = op === 'resgate' ? -Math.abs(val) : Math.abs(val);

    const ex = state.caixinhas.find(c => c.nome_meta.toLowerCase() === meta.toLowerCase());
    if (ex) {
        ex.saldo_atual = Math.max(0, (Number(ex.saldo_atual) || 0) + finalVal);
        if (alvo > 0) ex.valor_alvo = alvo;
        ex.prazo = prazo;
    } else {
        state.caixinhas.push({
            nome_meta: meta,
            valor_alvo: alvo,
            saldo_atual: Math.max(0, finalVal),
            prazo
        });
    }

    salvarBancoLocal();
    triggerRefresh();
    fecharModalCaixinha();
    mostrarToast(`Caixinha "${meta}" atualizada!`, 'ok');

    await enviarPostServidor({
        origem: 'frontend',
        acao: 'nova_operacao',
        dados: {
            acao: 'caixinha',
            valor: finalVal,
            valor_alvo: alvo,
            prazo,
            meta_destino: meta,
            descricao: (op === 'resgate' ? 'Resgate ' : 'Aporte ') + meta
        }
    });
}

async function excluirCaixinha(meta, idx) {
    state.caixinhas.splice(idx, 1);
    salvarBancoLocal();
    triggerRefresh();
    mostrarToast(`Caixinha "${meta}" removida.`, 'ok');
    await enviarPostServidor({
        origem: 'frontend',
        acao: 'deletar_item',
        tipo_alvo: 'caixinha',
        id: meta
    });
}

    Object.assign(F, { renderCaixinhas, abrirModalCaixinha, fecharModalCaixinha, confirmarMovimentacaoCaixinha, excluirCaixinha });
})(window.FinOps = window.FinOps || {});
