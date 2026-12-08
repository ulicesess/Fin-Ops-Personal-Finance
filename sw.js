// ============================================================================
// A.R.G.O.S. FIN-OPS — SERVICE WORKER PWA (OTIMIZADO PARA iPHONE & GAS)
// ============================================================================
// REGRA DE OURO: NUNCA intercepta nem faz cache de chamadas ao Google Apps Script
// (script.google.com / script.googleusercontent.com) nem à Gemini API.

const CACHE_VERSION = 'finops-shell-v1.0.3';
const RUNTIME_CACHE = 'finops-runtime-v1.0.3';

const APP_SHELL_ASSETS = [
    './',
    './index.html',
    './manifest.webmanifest',
    './css/tokens.css',
    './css/components.css',
    './css/pwa-ios.css',
    './js/main.js',
    './js/config.js',
    './js/state.js',
    './js/utils.js',
    './js/api.js',
    './js/media.js',
    './js/dashboard.js',
    './js/cards.js',
    './js/simulator.js',
    './js/calendar.js',
    './js/savings.js',
    './js/warranties.js',
    './js/alerts.js',
    './js/ai-capture.js',
    './js/reports.js',
    './js/vault-ui.js',
    './js/pwa.js',
    './icons/icon.svg',
    './icons/apple-touch-icon.png',
    './icons/icon-192.png',
    './icons/icon-512.png'
];

const BYPASS_HOSTS = [
    'script.google.com',
    'script.googleusercontent.com',
    'generativelanguage.googleapis.com',
    'api.telegram.org'
];

const CACHEABLE_CDN_HOSTS = [
    'cdn.jsdelivr.net',
    'cdnjs.cloudflare.com',
    'fonts.googleapis.com',
    'fonts.gstatic.com'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_VERSION)
            .then((cache) => cache.addAll(APP_SHELL_ASSETS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((keys) =>
            Promise.all(
                keys
                    .filter((k) => k !== CACHE_VERSION && k !== RUNTIME_CACHE)
                    .map((k) => caches.delete(k))
            )
        ).then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const req = event.request;

    // 1. Nunca intercepta POST/PUT/DELETE (gravações no Google Apps Script / Gemini)
    if (req.method !== 'GET') return;

    const url = new URL(req.url);

    // 2. Bypass total para APIs dinâmicas (GAS, Gemini, Telegram)
    if (BYPASS_HOSTS.some((h) => url.hostname.endsWith(h))) {
        return;
    }

    // 3. Navegação de documento HTML -> Network-First com fallback para App Shell offline
    if (req.mode === 'navigate') {
        event.respondWith(
            fetch(req)
                .then((res) => {
                    if (res && res.ok) {
                        const clone = res.clone();
                        caches.open(CACHE_VERSION).then((c) => c.put('./index.html', clone));
                    }
                    return res;
                })
                .catch(() => caches.match('./index.html'))
        );
        return;
    }

    // 4. Arquivos do próprio App Shell (mesma origem) -> Stale-While-Revalidate
    if (url.origin === self.location.origin) {
        event.respondWith(
            caches.match(req).then((cached) => {
                const fetchPromise = fetch(req)
                    .then((networkRes) => {
                        if (networkRes && networkRes.ok) {
                            const clone = networkRes.clone();
                            caches.open(CACHE_VERSION).then((c) => c.put(req, clone));
                        }
                        return networkRes;
                    })
                    .catch(() => cached);
                return cached || fetchPromise;
            })
        );
        return;
    }

    // 5. CDNs estáticos (Tailwind, Chart.js, FontAwesome, Google Fonts) -> Cache-First c/ atualização
    if (CACHEABLE_CDN_HOSTS.some((h) => url.hostname.endsWith(h))) {
        event.respondWith(
            caches.open(RUNTIME_CACHE).then((cache) =>
                cache.match(req).then((cached) => {
                    if (cached) return cached;
                    return fetch(req).then((networkRes) => {
                        if (networkRes && (networkRes.ok || networkRes.type === 'opaque')) {
                            cache.put(req, networkRes.clone());
                        }
                        return networkRes;
                    }).catch(() => cached);
                })
            )
        );
    }
});
