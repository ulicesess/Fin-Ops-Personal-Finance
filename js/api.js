(function (F) {
    'use strict';
    const { state, obterWebAppUrl, salvarBancoLocal, carregarBancoLocal, triggerRefresh, triggerBadgeUpdate, parsearValorBR, formatarDataPlanilha, detectarTipoSemantico, classificarCategoriaOficial, ehAssinaturaRecorrenteEstrita, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — INTEGRAÇÃO COM GOOGLE APPS SCRIPT (doGet / doPost)
// Mantém 100% de compatibilidade com Codigo_Virgem_v5.gs
// ============================================================================


function atualizarIndicadorConexao(estado, texto) {
    const statusText = document.getElementById('syncStatusText');
    const dot = document.getElementById('syncDot');
    if (statusText && texto) statusText.innerText = texto;
    if (dot) {
        dot.className = 'w-2 h-2 rounded-full inline-block shrink-0 ' + (
            estado === 'syncing'
                ? 'bg-amber-400 animate-pulse'
                : estado === 'error'
                    ? 'bg-red-500'
                    : estado === 'local'
                        ? 'bg-[#706194]'
                        : 'bg-emerald-500'
        );
    }
}

async function carregarDadosServidor(silencioso = false) {
    const url = obterWebAppUrl();
    const iconSync = document.getElementById('iconSyncHeader');

    triggerBadgeUpdate();

    if (!url || !url.startsWith('https://script.google.com')) {
        carregarBancoLocal();
        atualizarIndicadorConexao('local', 'Cofre local isolado ativo');
        triggerRefresh();
        return;
    }

    if (!navigator.onLine) {
        carregarBancoLocal();
        atualizarIndicadorConexao('error', 'Sem internet • Exibindo cache local');
        triggerRefresh();
        if (!silencioso) mostrarToast('Você está offline. Exibindo dados em cache local.', 'warn');
        return;
    }

    if (iconSync) iconSync.classList.add('animate-spin');
    atualizarIndicadorConexao('syncing', 'Sincronizando com sua planilha...');

    try {
        const response = await fetch(url, { method: 'GET', redirect: 'follow' });
        const dados = await response.json();

        if (dados && dados.status === 'ok') {
            state.transacoes = Array.isArray(dados.Transacoes)
                ? dados.Transacoes.map((item, idx) => {
                    const vals = Object.values(item);
                    const desc = item['Descrição'] || item.Descricao || item.descricao || vals[4] || 'Lançamento';
                    const tipoRaw = item.Tipo || item.tipo || vals[2];
                    const catRaw = item.Categoria || item.categoria || vals[3] || '';
                    const tipoNorm = detectarTipoSemantico(desc, tipoRaw, catRaw);
                    return {
                        id: item.ID || item.id || vals[0] || ('TX-' + idx),
                        data: formatarDataPlanilha(item.Data || item.data || vals[1]),
                        tipo: tipoNorm,
                        categoria: classificarCategoriaOficial(desc, tipoNorm, catRaw),
                        descricao: desc,
                        valor: parsearValorBR(item.Valor !== undefined ? item.Valor : vals[5]),
                        pagamento: item['Método'] || item.Metodo || item.metodo || vals[6] || 'PIX',
                        status: item.Status || item.status || vals[7] || 'Confirmado',
                        membro: item.Membro || item.membro || vals[8] || 'Principal'
                    };
                }).filter(t => t.valor > 0).reverse()
                : [];

            state.contasCartoes = Array.isArray(dados.Contas_Cartoes)
                ? dados.Contas_Cartoes.map(c => {
                    const vals = Object.values(c);
                    return {
                        nome_conta: c.Nome_Conta || c.nome_conta || vals[0] || 'Cartão Principal',
                        tipo: c.Tipo || c.tipo || vals[1] || 'Cartão de Crédito',
                        limite_total: parsearValorBR(c.Limite_Total !== undefined ? c.Limite_Total : vals[2]),
                        saldo_atual: parsearValorBR(c.Saldo_Atual !== undefined ? c.Saldo_Atual : vals[3]),
                        gasto_mes: parsearValorBR(c.Gasto_Mes !== undefined ? c.Gasto_Mes : (c.gasto_mes !== undefined ? c.gasto_mes : 0)),
                        fatura_fechada: parsearValorBR(c.Fatura_Fechada !== undefined ? c.Fatura_Fechada : (c.fatura_fechada || 0)),
                        fatura_fechada_pendente: parsearValorBR(c.Fatura_Fechada_Pendente !== undefined ? c.Fatura_Fechada_Pendente : (c.fatura_fechada_pendente || 0)),
                        pagamentos_fatura: parsearValorBR(c.Pagamentos_Fatura !== undefined ? c.Pagamentos_Fatura : (c.pagamentos_fatura || 0)),
                        ajuste_calibragem: parsearValorBR(c.Ajuste_Calibragem !== undefined ? c.Ajuste_Calibragem : (c.ajuste_calibragem || 0)),
                        cheque_especial: parsearValorBR(c.Cheque_Especial_Limite !== undefined ? c.Cheque_Especial_Limite : (c.cheque_especial || 0)),
                        fechamento: String(c.Fechamento || c.fechamento || vals[4] || 'Dia 10')
                    };
                }).filter(c => Boolean(c.nome_conta))
                : [];

            state.caixinhas = Array.isArray(dados.Caixinhas)
                ? dados.Caixinhas.map((cx, i) => {
                    const vals = Object.values(cx);
                    const nome = cx.Nome_Meta || cx.nome_meta || vals[0] || ('Meta ' + (i + 1));
                    const alvo = parsearValorBR(cx.Valor_Alvo !== undefined ? cx.Valor_Alvo : vals[1]);
                    const saldo = parsearValorBR(cx.Saldo_Atual !== undefined ? cx.Saldo_Atual : vals[2]);
                    const prazo = cx.Prazo || cx.prazo || vals[3] || 'Sem prazo';
                    return {
                        nome_meta: String(nome).trim(),
                        valor_alvo: alvo > 0 ? alvo : (saldo > 0 ? saldo * 2 : 1000),
                        saldo_atual: saldo,
                        prazo: String(prazo).includes('T') ? formatarDataPlanilha(prazo) : String(prazo)
                    };
                }).filter(c => Boolean(c.nome_meta))
                : [];

            state.compromissos = Array.isArray(dados.Recorrentes)
                ? dados.Recorrentes.map(r => {
                    const vals = Object.values(r);
                    const freqStr = String(r['Frequência'] || r.Frequencia || r.frequencia || vals[3] || 'Boleto');
                    const descStr = String(r['Descrição'] || r.Descricao || r.desc || vals[0] || 'Conta');
                    const ehAssinatura = ehAssinaturaRecorrenteEstrita({ desc: descStr, frequencia: freqStr, assinatura: r.assinatura });
                    return {
                        desc: descStr,
                        valor: parsearValorBR(r.Valor !== undefined ? r.Valor : vals[1]),
                        dia: r.Dia_Vencimento || r.dia || vals[2] || 'Dia 10',
                        frequencia: freqStr,
                        assinatura: ehAssinatura
                    };
                }).filter(r => r.valor > 0 || Boolean(r.desc))
                : [];

            state.garantias = Array.isArray(dados.Garantias)
                ? dados.Garantias.map((g, i) => {
                    const vals = Object.values(g);
                    return {
                        produto: g.Produto || g.produto || vals[0] || ('Equipamento ' + (i + 1)),
                        loja: g.Loja || g.loja || vals[1] || 'Loja',
                        data_compra: g.Data_Compra || g.data_compra || vals[2] || 'Recente',
                        prazo: g.Prazo_Garantia || g.prazo || vals[3] || '12 meses',
                        vencimento: g.Vencimento || g.vencimento || vals[4] || '',
                        status: g.Status || g.status || vals[5] || 'Vigente',
                        valor: parsearValorBR(g.Valor !== undefined ? g.Valor : vals[6])
                    };
                }).filter(g => Boolean(g.produto))
                : [];

            // Mantém espelho local para abertura instantânea offline no iPhone PWA
            salvarBancoLocal();

            const h = new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
            atualizarIndicadorConexao('ok', 'Sincronizado às ' + h);
            triggerRefresh();
            if (!silencioso) mostrarToast('Planilha sincronizada com sucesso!', 'ok', 2200);
        }
    } catch (err) {
        console.error('[FinOps API] Falha ao carregar servidor:', err);
        carregarBancoLocal();
        atualizarIndicadorConexao('error', 'Cache local • Verifique WEBAPP_URL');
        triggerRefresh();
        if (!silencioso) mostrarToast('Não foi possível conectar à planilha. Exibindo dados locais.', 'warn');
    } finally {
        if (iconSync) iconSync.classList.remove('animate-spin');
    }
}

async function enviarPostServidor(payloadObj) {
    const url = obterWebAppUrl();
    if (!url || !url.startsWith('https://script.google.com')) {
        salvarBancoLocal();
        return null;
    }
    if (!navigator.onLine) {
        salvarBancoLocal();
        mostrarToast('Salvo localmente (sem internet). Sincronize quando voltar a conexão.', 'warn');
        return null;
    }

    try {
        // IMPORTANTE: text/plain;charset=utf-8 evita CORS preflight OPTIONS no Google Apps Script
        const resp = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'text/plain;charset=utf-8' },
            body: JSON.stringify(payloadObj)
        });
        return resp;
    } catch (err) {
        console.error('[FinOps API] Falha no POST:', err);
        mostrarToast('Erro ao enviar para o Google Apps Script. Salvo localmente.', 'warn');
        return null;
    }
}

    Object.assign(F, { carregarDadosServidor, enviarPostServidor });
})(window.FinOps = window.FinOps || {});
