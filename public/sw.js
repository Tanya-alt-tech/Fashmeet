// Fashmeet service worker: lets the site install as an app and open offline.
// Pages, code and styles: always try the network first so updates show straight away.
// Photos in assets/img: served from the phone's cache after the first visit.
// Supabase and anything else from another site is never touched.
const CACHE = 'fashmeet-v2';
const SHELL = ['./', './index.html', './app.html', './offline.html', './assets/css/style.css', './assets/js/core.js', './assets/js/config.js', './assets/js/vendor/supabase.js', './assets/img/icon-192.png', './assets/img/favicon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  const isImg = url.pathname.includes('/assets/img/');
  if (isImg) {
    e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); } return res; })));
    return;
  }
  e.respondWith(fetch(req).then((res) => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === 'navigate' ? caches.match('./offline.html') : Response.error()))));
});
