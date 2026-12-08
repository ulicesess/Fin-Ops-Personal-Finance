(function (F) {
    'use strict';
    const { STORAGE_KEYS, THEME_COLORS, state, estaEmModoNuvem, limparDadosMemoria, triggerRefresh, carregarDadosServidor, enviarPostServidor, atualizarRelatorios, renderCalendario, executarSimuladorCompleto, renderGarantias, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — COFRE, PIN, TEMA, PRIVACIDADE, NAVEGAÇÃO & CONFIGURAÇÕES
// ============================================================================


function atualizarBadgeSeguranca() {
    const nome = localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'Investidor(a)';
    const h = document.getElementById('headerUserName');
    if (h) h.innerText = nome;
    const b = document.getElementById('badgeModoTexto');
    if (b) b.innerText = estaEmModoNuvem() ? 'Planilha Privada' : 'Cofre Local';
}

function selecionarModoCofreModal(m) {
    state.modoCofreModal = m;
    const btnLoc = document.getElementById('tabCofreLocalBtn');
    const btnNuv = document.getElementById('tabCofreNuvemBtn');
    const bNuv = document.getElementById('blocoCofreNuvem');
    const bLoc = document.getElementById('blocoCofreLocalInfo');
    if (!btnLoc || !btnNuv || !bNuv || !bLoc) return;

    if (m === 'nuvem') {
        btnNuv.className = 'py-2.5 px-3 rounded-xl text-xs font-bold bg-[#D96234] text-white cursor-pointer transition';
        btnLoc.className = 'py-2.5 px-3 rounded-xl text-xs font-bold text-muted cursor-pointer transition';
        bNuv.classList.remove('hidden');
        bLoc.classList.add('hidden');
    } else {
        btnLoc.className = 'py-2.5 px-3 rounded-xl text-xs font-bold bg-[#D96234] text-white cursor-pointer transition';
        btnNuv.className = 'py-2.5 px-3 rounded-xl text-xs font-bold text-muted cursor-pointer transition';
        bNuv.classList.add('hidden');
        bLoc.classList.remove('hidden');
    }
}

function abrirModalCofreSeguranca() {
    const m = document.getElementById('modalCofreSeguranca');
    if (!m) return;
    m.classList.remove('hidden');
    m.classList.add('flex');

    const jaConfirmado = localStorage.getItem(STORAGE_KEYS.VAULT_CONFIRMED) === 'true';
    const btnFechar = document.getElementById('btnFecharCofreModal');
    if (btnFechar) btnFechar.classList.toggle('hidden', !jaConfirmado);

    const elNome = document.getElementById('cofreInputNome');
    const elUrl = document.getElementById('cofreInputUrl');
    const elGem = document.getElementById('cofreInputGemini');
    const elPin = document.getElementById('cofreInputPin');

    if (elNome) elNome.value = localStorage.getItem(STORAGE_KEYS.USER_NAME) || '';
    if (elUrl) elUrl.value = localStorage.getItem(STORAGE_KEYS.WEBAPP_URL) || '';
    if (elGem) elGem.value = localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '';
    if (elPin) elPin.value = localStorage.getItem(STORAGE_KEYS.VAULT_PIN) || '';

    selecionarModoCofreModal(estaEmModoNuvem() ? 'nuvem' : 'local');
}

function fecharModalCofreSeguranca() {
    const m = document.getElementById('modalCofreSeguranca');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
}

function confirmarAcessoCofre() {
    const nome = (document.getElementById('cofreInputNome')?.value || '').trim() || 'Investidor(a)';
    const url = state.modoCofreModal === 'nuvem' ? (document.getElementById('cofreInputUrl')?.value || '').trim() : '';
    const gem = (document.getElementById('cofreInputGemini')?.value || '').trim();
    const pin = (document.getElementById('cofreInputPin')?.value || '').trim();

    if (state.modoCofreModal === 'nuvem' && url && !url.startsWith('https://script.google.com')) {
        mostrarToast('A URL do Apps Script deve começar com https://script.google.com', 'warn');
        return;
    }

    localStorage.setItem(STORAGE_KEYS.VAULT_CONFIRMED, 'true');
    localStorage.setItem(STORAGE_KEYS.USER_NAME, nome);
    localStorage.setItem(STORAGE_KEYS.WEBAPP_URL, url);
    if (gem) localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, gem);
    if (pin) localStorage.setItem(STORAGE_KEYS.VAULT_PIN, pin);
    else localStorage.removeItem(STORAGE_KEYS.VAULT_PIN);
    sessionStorage.setItem(STORAGE_KEYS.PIN_UNLOCKED, 'true');

    fecharModalCofreSeguranca();
    carregarDadosServidor();
}

function validarPinDesbloqueio() {
    const dig = (document.getElementById('inputUnlockPin')?.value || '').trim();
    const pin = localStorage.getItem(STORAGE_KEYS.VAULT_PIN) || '';
    if (dig === pin) {
        sessionStorage.setItem(STORAGE_KEYS.PIN_UNLOCKED, 'true');
        const m = document.getElementById('modalDesbloqueioPin');
        if (m) {
            m.classList.add('hidden');
            m.classList.remove('flex');
        }
        document.getElementById('erroUnlockPin')?.classList.add('hidden');
        carregarDadosServidor();
    } else {
        document.getElementById('erroUnlockPin')?.classList.remove('hidden');
    }
}

function desconectarCofreAtual() {
    localStorage.removeItem(STORAGE_KEYS.VAULT_CONFIRMED);
    localStorage.removeItem(STORAGE_KEYS.WEBAPP_URL);
    localStorage.removeItem(STORAGE_KEYS.VAULT_PIN);
    limparDadosMemoria();
    triggerRefresh();
    abrirModalCofreSeguranca();
    mostrarToast('Sessão encerrada com segurança.', 'ok');
}

function mudarTema(t) {
    state.temaAtual = t === 'dark' ? 'dark' : 'light';
    localStorage.setItem(STORAGE_KEYS.TEMA, state.temaAtual);

    document.body.classList.toggle('dark-mode', state.temaAtual === 'dark');
    document.body.classList.toggle('light-mode', state.temaAtual !== 'dark');

    // Atualiza barra de status do iPhone / Safari PWA dinamicamente
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
        metaTheme.setAttribute('content', THEME_COLORS[state.temaAtual]);
    }

    // Destaque nos botões de tema
    const btnLight = document.getElementById('btnLight');
    const btnDark = document.getElementById('btnDark');
    if (btnLight && btnDark) {
        btnLight.classList.toggle('bg-[#D96234]', state.temaAtual === 'light');
        btnLight.classList.toggle('text-white', state.temaAtual === 'light');
        btnDark.classList.toggle('bg-[#D96234]', state.temaAtual === 'dark');
        btnDark.classList.toggle('text-white', state.temaAtual === 'dark');
    }

    const labelTemaMobile = document.getElementById('sheetTemaLabel');
    if (labelTemaMobile) {
        labelTemaMobile.innerText = state.temaAtual === 'dark' ? 'Modo Claro' : 'Modo Escuro';
    }

    triggerRefresh();
}

function alternarTemaMobile() {
    mudarTema(state.temaAtual === 'dark' ? 'light' : 'dark');
}

function aplicarPrivacidadeUI() {
    document.body.classList.toggle('privacy-masked', state.privacidadeAtiva);
    const icone = document.getElementById('iconPrivacidade');
    if (icone) {
        icone.className = state.privacidadeAtiva ? 'fa-solid fa-eye-slash text-[#D96234]' : 'fa-solid fa-eye text-muted';
    }
    const iconeHero = document.getElementById('iconPrivacidadeHero');
    if (iconeHero) {
        iconeHero.className = state.privacidadeAtiva ? 'fa-solid fa-eye-slash' : 'fa-solid fa-eye';
    }
}

function alternarPrivacidadeSaldos() {
    state.privacidadeAtiva = !state.privacidadeAtiva;
    localStorage.setItem(STORAGE_KEYS.PRIVACIDADE, String(state.privacidadeAtiva));
    aplicarPrivacidadeUI();
}

function abrirSheetMais() {
    const sheet = document.getElementById('modalMaisSheet');
    if (sheet) {
        sheet.classList.remove('hidden');
        sheet.classList.add('flex');
    }
}

function fecharSheetMais() {
    const sheet = document.getElementById('modalMaisSheet');
    if (sheet) {
        sheet.classList.add('hidden');
        sheet.classList.remove('flex');
    }
}

function mudarAba(aba) {
    state.abaAtual = aba;
    fecharSheetMais();

    document.querySelectorAll('.tab-content').forEach(el => el.classList.add('hidden'));
    const target = document.getElementById('tab-' + aba);
    if (target) target.classList.remove('hidden');

    // Atualiza estado ativo na sidebar desktop e tabbar mobile
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('nav-active', 'bg-[#D96234]/15', 'text-[#D96234]'));
    document.querySelectorAll('[data-tab="' + aba + '"]').forEach(b => {
        b.classList.add('nav-active');
    });

    // Destaca o botão "Extrato" no mobile quando estiver em Entradas ou Saídas
    if (aba === 'entradas' || aba === 'saidas') {
        document.getElementById('mobileTabExtrato')?.classList.add('nav-active');
    }
    // Destaca "Menu" no mobile quando estiver em abas secundárias
    const abasSecundarias = ['caixinhas', 'simulador', 'calendario', 'garantias', 'previsoes', 'relatorios', 'config'];
    if (abasSecundarias.includes(aba)) {
        document.getElementById('mobileTabMais')?.classList.add('nav-active');
    }

    // Rola para o topo suavemente ao trocar de aba
    const scroller = document.getElementById('mainScrollContainer');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    else window.scrollTo({ top: 0, behavior: 'smooth' });

    if (aba === 'relatorios') atualizarRelatorios();
    if (aba === 'calendario') renderCalendario();
    if (aba === 'simulador') executarSimuladorCompleto();
    if (aba === 'garantias') renderGarantias();
    if (aba === 'config') {
        const elMeta = document.getElementById('configMetaMensal');
        if (elMeta) elMeta.value = localStorage.getItem(STORAGE_KEYS.META_MENSAL) || localStorage.getItem(STORAGE_KEYS.LEGACY_META_MENSAL) || '';
        const elNome = document.getElementById('configUserName');
        if (elNome) elNome.value = localStorage.getItem(STORAGE_KEYS.USER_NAME) || '';
        const elUrl = document.getElementById('configWebAppUrl');
        if (elUrl) elUrl.value = localStorage.getItem(STORAGE_KEYS.WEBAPP_URL) || '';
        const elKey = document.getElementById('configApiKey');
        if (elKey) elKey.value = localStorage.getItem(STORAGE_KEYS.GEMINI_KEY) || '';
    }
}

async function salvarConfiguracoes() {
    const nome = (document.getElementById('configUserName')?.value || '').trim();
    const url = (document.getElementById('configWebAppUrl')?.value || '').trim();
    const key = (document.getElementById('configApiKey')?.value || '').trim();
    const pin = (document.getElementById('configVaultPin')?.value || '').trim();
    const metaEl = document.getElementById('configMetaMensal');
    const metaVal = metaEl ? (parseFloat(metaEl.value) || 0) : 0;

    if (url && !url.startsWith('https://script.google.com')) {
        mostrarToast('URL inválida. Ela precisa começar com https://script.google.com', 'warn');
        return;
    }

    if (nome) localStorage.setItem(STORAGE_KEYS.USER_NAME, nome);
    localStorage.setItem(STORAGE_KEYS.WEBAPP_URL, url);
    localStorage.setItem(STORAGE_KEYS.GEMINI_KEY, key);
    localStorage.setItem(STORAGE_KEYS.META_MENSAL, String(metaVal));
    localStorage.setItem(STORAGE_KEYS.LEGACY_META_MENSAL, String(metaVal));
    if (pin) localStorage.setItem(STORAGE_KEYS.VAULT_PIN, pin);

    if (url && url.startsWith('https://script.google.com') && metaVal > 0) {
        await enviarPostServidor({
            origem: 'frontend',
            acao: 'salvar_meta_mensal',
            meta_mensal: metaVal,
            nome: nome || 'Investidor(a)'
        });
    }

    mostrarToast('Configurações salvas!', 'ok');
    carregarDadosServidor();
}

    Object.assign(F, { atualizarBadgeSeguranca, selecionarModoCofreModal, abrirModalCofreSeguranca, fecharModalCofreSeguranca, confirmarAcessoCofre, validarPinDesbloqueio, desconectarCofreAtual, mudarTema, alternarTemaMobile, aplicarPrivacidadeUI, alternarPrivacidadeSaldos, abrirSheetMais, fecharSheetMais, mudarAba, salvarConfiguracoes });
})(window.FinOps = window.FinOps || {});
