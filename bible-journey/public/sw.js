// Offline support and study reminders.
const APP = 'bj-app-__BUILD__', BIBLE = 'bj-bible-v1';

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(APP).then((c) => c.addAll(['/', '/theme.js', '/icon.svg', '/manifest.webmanifest', '/bible/index.json'])).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== APP && k !== BIBLE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

const keep = async (name, req, res) => { if (res.ok && res.type === 'basic') { const c = await caches.open(name); await c.put(req, res.clone()); } return res; };

self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return; // Personal data is never cached here.
  if (req.mode === 'navigate') { // Always try the newest app first.
    e.respondWith(fetch(req).then((r) => keep(APP, '/', r)).catch(async () => (await caches.match('/')) || Response.error()));
  } else if (url.pathname.startsWith('/bible/') && url.pathname !== '/bible/index.json') {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => keep(BIBLE, req, r))));
  } else if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => keep(APP, req, r))));
  } else {
    e.respondWith(fetch(req).then((r) => keep(APP, req, r)).catch(async () => (await caches.match(req)) || Response.error()));
  }
});

self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json(); } catch { /* empty message */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Bible Journey', {
    body: d.body || '', tag: d.tag || 'study', renotify: true, icon: '/icon-192.png', badge: '/badge.png', lang: d.lang, dir: d.dir || 'auto', data: { url: d.url || '/' },
  }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL(e.notification.data?.url || '/', location.origin).href;
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const c = cs.find((x) => new URL(x.url).origin === location.origin);
    return c ? c.focus() : self.clients.openWindow(url);
  }));
});
