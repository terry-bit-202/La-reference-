// Lets the app open without internet once it has been opened one time.
// IMPORTANT: change the version name below every time you upload new files
// (orn-v1 -> orn-v2 ...), so the phones replace their old copy.
const V = 'orn-v1';
const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
const FILES = ['./', './index.html', './app.js', './firebase-config.js', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
const SDK_FILES = ['firebase-app.js', 'firebase-auth.js', 'firebase-firestore.js'].map(f => SDK + f);

self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(async c => {
    await c.addAll(FILES);
    await Promise.all(SDK_FILES.map(u => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.href.startsWith(SDK)) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request).then(res => {
      if (res.ok) { const c = res.clone(); caches.open(V).then(x => x.put(e.request, c)); }
      return res;
    })));
    return;
  }
  if (u.origin !== location.origin) return;
  // own files: newest version when online, saved copy when offline
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const c = r.clone(); caches.open(V).then(x => x.put(e.request, c)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html'))));
});
