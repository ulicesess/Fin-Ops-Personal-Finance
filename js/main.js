(function (F) {
    'use strict';
    const { STORAGE_KEYS, state, sanitizarSegurancaV2, registerRefreshHandler, registerBadgeHandler, carregarDadosServidor, alternarGravacaoVoz, handleModalFile, atualizarTudo, alterarFiltroMembro, filtrarListaTransacoes, registerDashboardHooks, abrirModalCaixinha, fecharModalCaixinha, confirmarMovimentacaoCaixinha, excluirCaixinha, removerGarantia, registerCardsHooks, abrirModalLimite, fecharModalLimite, confirmarNovoLimite, atualizarLabelsModalCartao, calcularFechamentoAproximadoModal, atualizarPreviewCicloModal, lancarDiretoNoCartao, lancarEntradaDiretoNaConta, pagarFaturaCartaoIndividual, abrirModalCalibrarCartao, fecharModalCalibrarCartao, confirmarCalibragemCartao, removerCartaoIndividual, simularImpactoCompra, registerSimulatorHooks, executarSimuladorCompleto, confirmarLancamentoSimulador, filtrarCalendarioTipo, alternarCamposParceladoCalendario, renderCalendario, darBaixaCompromissoCalendario, mudarMesCalendario, adicionarCompromisso, removerCompromisso, abrirModalCentralAlertas, fecharModalCentralAlertas, dispararAlertasTelegramWeb, dispararRelatorioSemanalWeb, gerarDiagnosticoRapidoChat, enviarMensagemChatIA, abrirModalRegistro, fecharModalRegistro, processarRegistroIA, removerTransacaoServidor, atualizarRelatorios, atualizarBadgeSeguranca, selecionarModoCofreModal, abrirModalCofreSeguranca, fecharModalCofreSeguranca, confirmarAcessoCofre, validarPinDesbloqueio, desconectarCofreAtual, mudarTema, alternarTemaMobile, aplicarPrivacidadeUI, alternarPrivacidadeSaldos, abrirSheetMais, fecharSheetMais, mudarAba, salvarConfiguracoes, inicializarPWA, dispararInstalacaoPWA, abrirGuiaInstalacaoIOS, fecharGuiaInstalacaoIOS, dispensarBannerIOS } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — PONTO DE ENTRADA (ES MODULE ORCHESTRATOR)
// ============================================================================


// 1. Sanitização inicial de segurança
sanitizarSegurancaV2();

// 2. Registro de hooks acíclicos entre módulos
registerRefreshHandler(atualizarTudo);
registerBadgeHandler(atualizarBadgeSeguranca);
registerDashboardHooks({ mudarAba });
registerCardsHooks({ abrirModalRegistro, executarSimuladorCompleto });
registerSimulatorHooks({ mudarAba });

// 3. Ponte global controlada para eventos declarativos no HTML
Object.assign(window, {
    // Sync & API
    carregarDadosServidor,

    // Mídia & Captura IA
    alternarGravacaoVoz,
    handleModalFile,
    abrirModalRegistro,
    fecharModalRegistro,
    processarRegistroIA,
    removerTransacaoServidor,

    // Dashboard & Filtros
    alterarFiltroMembro,
    filtrarListaTransacoes,

    // Caixinhas
    abrirModalCaixinha,
    fecharModalCaixinha,
    confirmarMovimentacaoCaixinha,
    excluirCaixinha,

    // Garantias
    removerGarantia,

    // Cartões
    abrirModalLimite,
    fecharModalLimite,
    confirmarNovoLimite,
    atualizarLabelsModalCartao,
    calcularFechamentoAproximadoModal,
    atualizarPreviewCicloModal,
    lancarDiretoNoCartao,
    lancarEntradaDiretoNaConta,
    pagarFaturaCartaoIndividual,
    abrirModalCalibrarCartao,
    fecharModalCalibrarCartao,
    confirmarCalibragemCartao,
    removerCartaoIndividual,
    simularImpactoCompra,

    // Simulador Completo
    executarSimuladorCompleto,
    confirmarLancamentoSimulador,

    // Calendário
    filtrarCalendarioTipo,
    alternarCamposParceladoCalendario,
    renderCalendario,
    darBaixaCompromissoCalendario,
    mudarMesCalendario,
    adicionarCompromisso,
    removerCompromisso,

    // Alertas & Telegram
    abrirModalCentralAlertas,
    fecharModalCentralAlertas,
    dispararAlertasTelegramWeb,
    dispararRelatorioSemanalWeb,

    // Chat IA
    gerarDiagnosticoRapidoChat,
    enviarMensagemChatIA,

    // Relatórios
    atualizarRelatorios,

    // Cofre, PIN, Tema, Privacidade & Navegação
    selecionarModoCofreModal,
    abrirModalCofreSeguranca,
    fecharModalCofreSeguranca,
    confirmarAcessoCofre,
    validarPinDesbloqueio,
    desconectarCofreAtual,
    mudarTema,
    alternarTemaMobile,
    alternarPrivacidadeSaldos,
    abrirSheetMais,
    fecharSheetMais,
    mudarAba,
    salvarConfiguracoes,

    // PWA iPhone
    dispararInstalacaoPWA,
    abrirGuiaInstalacaoIOS,
    fecharGuiaInstalacaoIOS,
    dispensarBannerIOS
});

// 4. Inicialização da Aplicação
function iniciarAplicacao() {
    const h = new Date();
    const selMes = document.getElementById('selectMes');
    const selAno = document.getElementById('selectAno');
    if (selMes) selMes.value = String(h.getMonth() + 1).padStart(2, '0');
    if (selAno) selAno.value = String(h.getFullYear());

    const elMeta = document.getElementById('configMetaMensal');
    if (elMeta) {
        elMeta.value = localStorage.getItem(STORAGE_KEYS.META_MENSAL) ||
            localStorage.getItem(STORAGE_KEYS.LEGACY_META_MENSAL) || '';
    }

    aplicarPrivacidadeUI();
    mudarTema(state.temaAtual);
    inicializarPWA();

    // Suporte a deep-link de PWA Shortcuts (?acao=lancar | ?aba=cartoes | ?aba=simulador)
    const params = new URLSearchParams(window.location.search);
    const abaInicial = params.get('aba');
    const acaoInicial = params.get('acao');

    const conf = localStorage.getItem(STORAGE_KEYS.VAULT_CONFIRMED) === 'true';
    const pin = localStorage.getItem(STORAGE_KEYS.VAULT_PIN) || '';
    const unl = sessionStorage.getItem(STORAGE_KEYS.PIN_UNLOCKED) === 'true';

    if (!conf) {
        abrirModalCofreSeguranca();
    } else if (pin && !unl) {
        const m = document.getElementById('modalDesbloqueioPin');
        if (m) {
            m.classList.remove('hidden');
            m.classList.add('flex');
        }
    } else {
        carregarDadosServidor(true);
        if (abaInicial) mudarAba(abaInicial);
        if (acaoInicial === 'lancar') setTimeout(() => abrirModalRegistro(), 250);
    }
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', iniciarAplicacao);
} else {
    iniciarAplicacao();
}
})(window.FinOps = window.FinOps || {});
