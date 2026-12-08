(function (F) {
    'use strict';
    const { DEFAULT_WEBAPP_URL, STORAGE_KEYS } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — ESTADO GLOBAL E PERSISTÊNCIA DO COFRE LOCAL
// ============================================================================


const agora = new Date();

const state = {
    transacoes: [],
    contasCartoes: [],
    caixinhas: [],
    compromissos: [],
    garantias: [],
    filtroMembroAtual: 'todos',
    modoCofreModal: 'local',
    filtroCalendarioTipo: 'todos',
    abaAtual: 'home',

    // Gráficos Chart.js
    charts: {
        home: null,
        entradas: null,
        saidas: null,
        ano: null,
        mes: null
    },

    // Mídia & Áudio (compatível iOS Safari + Android/Desktop)
    media: {
        modalFileBase64: null,
        modalFileMime: null,
        mediaRecorder: null,
        audioChunks: [],
        gravandoAudio: false,
        audioGravadoBase64: null,
        audioGravadoMime: 'audio/webm',
        audioTimerInterval: null
    },

    // Edição de Cartões
    cardEdit: {
        indice: -1,
        nomeOriginal: ''
    },

    // Tema, Privacidade e Calendário
    temaAtual: localStorage.getItem(STORAGE_KEYS.TEMA) || 'light',
    privacidadeAtiva: localStorage.getItem(STORAGE_KEYS.PRIVACIDADE) === 'true',
    calMesAtual: agora.getMonth(),
    calAnoAtual: agora.getFullYear(),

    // Tipo forçado no modal de registro
    tipoForcadoTemp: '',

    // Filtros rápidos de busca nas abas Entradas/Saídas
    buscaEntradas: '',
    buscaSaidas: ''
};

let _refreshHandler = null;
let _badgeHandler = null;

function registerRefreshHandler(fn) {
    _refreshHandler = fn;
}

function triggerRefresh() {
    if (typeof _refreshHandler === 'function') {
        _refreshHandler();
    }
}

function registerBadgeHandler(fn) {
    _badgeHandler = fn;
}

function triggerBadgeUpdate() {
    if (typeof _badgeHandler === 'function') {
        _badgeHandler();
    }
}

function sanitizarSegurancaV2() {
    const ok = localStorage.getItem(STORAGE_KEYS.VAULT_CONFIRMED);
    if (!ok) {
        localStorage.removeItem(STORAGE_KEYS.WEBAPP_URL);
        localStorage.removeItem(STORAGE_KEYS.LEGACY_WEBAPP_URL);
    }
}

function obterPerfilCofreId() {
    const nome = (localStorage.getItem(STORAGE_KEYS.USER_NAME) || 'padrao')
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '_');
    return 'finops_vault_' + nome;
}

function obterWebAppUrl() {
    const el = document.getElementById('configWebAppUrl');
    const v = el ? el.value.trim() : '';
    return (v || localStorage.getItem(STORAGE_KEYS.WEBAPP_URL) || DEFAULT_WEBAPP_URL).trim();
}

function estaEmModoNuvem() {
    return obterWebAppUrl().startsWith('https://script.google.com');
}

function obterMetaMensal() {
    return parseFloat(
        localStorage.getItem(STORAGE_KEYS.META_MENSAL) ||
        localStorage.getItem(STORAGE_KEYS.LEGACY_META_MENSAL) ||
        '0'
    ) || 0;
}

function salvarBancoLocal() {
    const chave = obterPerfilCofreId();
    localStorage.setItem(chave, JSON.stringify({
        transacoes: state.transacoes,
        contasCartoes: state.contasCartoes,
        caixinhas: state.caixinhas,
        compromissos: state.compromissos,
        garantias: state.garantias
    }));
}

function carregarBancoLocal() {
    try {
        const b = localStorage.getItem(obterPerfilCofreId());
        if (b) {
            const p = JSON.parse(b);
            state.transacoes = p.transacoes || [];
            state.contasCartoes = p.contasCartoes || [];
            state.caixinhas = p.caixinhas || [];
            state.compromissos = p.compromissos || [];
            state.garantias = p.garantias || [];
        } else {
            limparDadosMemoria();
        }
    } catch (e) {
        limparDadosMemoria();
    }
}

function limparDadosMemoria() {
    state.transacoes = [];
    state.contasCartoes = [];
    state.caixinhas = [];
    state.compromissos = [];
    state.garantias = [];
}

    Object.assign(F, { registerRefreshHandler, triggerRefresh, registerBadgeHandler, triggerBadgeUpdate, sanitizarSegurancaV2, obterPerfilCofreId, obterWebAppUrl, estaEmModoNuvem, obterMetaMensal, salvarBancoLocal, carregarBancoLocal, limparDadosMemoria, state });
})(window.FinOps = window.FinOps || {});
