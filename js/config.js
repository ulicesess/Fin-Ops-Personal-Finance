(function (F) {
    'use strict';
// ============================================================================
// A.R.G.O.S. FIN-OPS — CONFIGURAÇÕES E CONSTANTES OFICIAIS
// ============================================================================

const DEFAULT_WEBAPP_URL = '';

const CATEGORIAS_RECEITA = [
    'Sustento e Ofertas',
    'Salário e Serviços',
    'Doações e Presentes',
    'Rendimentos',
    'Reembolsos'
];

const CATEGORIAS_DESPESA = [
    'Moradia',
    'Alimentação',
    'Lazer e Restaurantes',
    'Transporte',
    'Saúde',
    'Educação',
    'Ministério e Doações',
    'Cuidados Pessoais',
    'Imprevistos e Taxas'
];

const CHART_PALETTE = [
    '#D96234',
    '#333F2F',
    '#706194',
    '#40628D',
    '#10b981',
    '#f59e0b',
    '#ec4899',
    '#6366f1',
    '#14b8a6'
];

const THEME_COLORS = {
    light: '#F6EFE4',
    dark: '#141518'
};

const STORAGE_KEYS = {
    VAULT_CONFIRMED: 'argos_vault_v2_confirmed',
    WEBAPP_URL: 'argos_webapp_url',
    LEGACY_WEBAPP_URL: 'finops_webapp_url',
    USER_NAME: 'argos_user_name',
    GEMINI_KEY: 'argos_gemini_key',
    VAULT_PIN: 'argos_vault_pin',
    META_MENSAL: 'argos_meta_mensal',
    LEGACY_META_MENSAL: 'finops_meta_mensal',
    TEMA: 'argos_tema',
    PRIVACIDADE: 'argos_privacy_masked',
    PIN_UNLOCKED: 'argos_pin_unlocked',
    IOS_INSTALL_DISMISSED: 'argos_ios_install_dismissed'
};

    Object.assign(F, { DEFAULT_WEBAPP_URL, CATEGORIAS_RECEITA, CATEGORIAS_DESPESA, CHART_PALETTE, THEME_COLORS, STORAGE_KEYS });
})(window.FinOps = window.FinOps || {});
