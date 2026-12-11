// Service worker: lets the app open without internet once it has been loaded once.
// IMPORTANT: change the version name below every time you upload a new index.html,
// so the phones replace their old copy.
const V = 'lr-online-v11';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const FILES = ['./', './index.html', './firebase-config.js', './manifest.webmanifest',
  './logo.webp', './icon-192.png', './icon-512.png'];
const SDK_FILES = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => SDK + f);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(async c => {
    await c.addAll(FILES);
    // Firebase library: cached too, so the app can start offline. Not fatal if it fails.
    await Promise.all(SDK_FILES.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
  }).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);

  // Firebase library files never change for a given version number: cache first.
  if (u.href.startsWith(SDK)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(e.request, c)); }
      return res;
    })));
    return;
  }
  if (u.origin !== location.origin) return;

  // Own files: network first (always the newest version), cache when offline.
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});
