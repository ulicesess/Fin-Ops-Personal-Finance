(function (F) {
    'use strict';
    const { STORAGE_KEYS, mostrarToast } = F;

// ============================================================================
// A.R.G.O.S. FIN-OPS — PWA ENGINE & OTIMIZAÇÕES iPHONE (iOS SAFARI)
// ============================================================================


let deferredInstallPrompt = null;

function ehDispositivoIOS() {
    const ua = window.navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function estaEmModoStandalone() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
}

function inicializarPWA() {
    registrarServiceWorker();
    configurarMonitorConexao();
    configurarPromptInstalacao();
}

async function registrarServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    // Service Worker exige HTTPS ou localhost
    const isSecure = window.location.protocol === 'https:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    if (!isSecure) return;

    try {
        const reg = await navigator.serviceWorker.register('./sw.js', { scope: './' });
        reg.addEventListener('updatefound', () => {
            const newWorker = reg.installing;
            if (!newWorker) return;
            newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                    mostrarToast('Nova versão do Fin Ops pronta! Recarregue para atualizar.', 'ok', 5000);
                }
            });
        });
    } catch (err) {
        console.warn('[FinOps PWA] Falha ao registrar Service Worker:', err);
    }
}

function configurarMonitorConexao() {
    const banner = document.getElementById('offlineBanner');
    const atualizar = () => {
        if (!banner) return;
        if (navigator.onLine) {
            banner.classList.add('hidden');
        } else {
            banner.classList.remove('hidden');
        }
    };
    window.addEventListener('online', () => {
        atualizar();
        mostrarToast('Conexão restabelecida! Toque em Sincronizar se desejar atualizar.', 'ok');
    });
    window.addEventListener('offline', () => {
        atualizar();
        mostrarToast('Modo offline ativo. Seus dados continuam salvos localmente.', 'warn');
    });
    atualizar();
}

function configurarPromptInstalacao() {
    const bannerIOS = document.getElementById('iosInstallCard');
    const btnInstalarApp = document.getElementById('btnInstalarPWA');

    // Android / Desktop Chrome/Edge
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredInstallPrompt = e;
        if (btnInstalarApp) btnInstalarApp.classList.remove('hidden');
    });

    // iPhone Safari fora do modo Standalone
    if (ehDispositivoIOS() && !estaEmModoStandalone()) {
        const dispensado = localStorage.getItem(STORAGE_KEYS.IOS_INSTALL_DISMISSED) === 'true';
        if (bannerIOS && !dispensado) {
            bannerIOS.classList.remove('hidden');
        }
    }
}

async function dispararInstalacaoPWA() {
    if (deferredInstallPrompt) {
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        if (choice?.outcome === 'accepted') {
            mostrarToast('Fin Ops instalado com sucesso!', 'ok');
        }
        return;
    }

    // No iPhone Safari não existe beforeinstallprompt: abre guia passo a passo
    abrirGuiaInstalacaoIOS();
}

function abrirGuiaInstalacaoIOS() {
    const m = document.getElementById('modalGuiaIOS');
    if (m) {
        m.classList.remove('hidden');
        m.classList.add('flex');
    }
}

function fecharGuiaInstalacaoIOS() {
    const m = document.getElementById('modalGuiaIOS');
    if (m) {
        m.classList.add('hidden');
        m.classList.remove('flex');
    }
}

function dispensarBannerIOS() {
    localStorage.setItem(STORAGE_KEYS.IOS_INSTALL_DISMISSED, 'true');
    document.getElementById('iosInstallCard')?.classList.add('hidden');
}

    Object.assign(F, { ehDispositivoIOS, estaEmModoStandalone, inicializarPWA, dispararInstalacaoPWA, abrirGuiaInstalacaoIOS, fecharGuiaInstalacaoIOS, dispensarBannerIOS });
})(window.FinOps = window.FinOps || {});
