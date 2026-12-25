// Network first, so menu and price changes show at once; falls back to the saved copy offline.
const C = 'tnj-12';
self.addEventListener('install', e => e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'shop.js', 'lang.js', 'scene.js', 'manifest.json', 'media/wordmark.svg'])).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== C).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin || /[?&](code|error)=/.test(e.request.url)) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request))); });
