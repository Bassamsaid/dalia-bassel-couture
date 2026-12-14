// Dalia Bassel Couture — service worker: network-first shell, cache-first images
// The version here and APP_VERSION in app.js move together.
const CACHE = 'dalia-v245';
const IMG_CACHE = 'dalia-img'; // uploaded files have immutable names -> safe to cache forever
const ASSETS = ['/', '/index.html', '/courses', '/courses.html', '/site.css', '/site.js',
  '/app', '/app.html', '/styles.css', '/app.js', '/admin.js', '/stock.js', '/stock.css', '/portal.js', '/manifest.json', '/icon.svg',
  '/fonts/Inter-latin.woff2', '/fonts/Inter-latin-ext.woff2', '/fonts/CormorantGaramond-latin.woff2', '/fonts/CormorantGaramond-latin-ext.woff2'];
// Videos are streamed in pieces (Range requests); a cached whole file answering
// those stops iPhones playing them inline, so they always come from the server.
const VIDEO = /\.(mp4|mov|m4v|webm)$/i;
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((k) => k !== CACHE && k !== IMG_CACHE).map((k) => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api')) return;
  // uploaded photos: cache-first (immutable filenames) — instant after first load
  if (url.pathname.startsWith('/uploads')) {
    if (VIDEO.test(url.pathname) || e.request.headers.has('range')) return; // straight to the server
    e.respondWith(caches.open(IMG_CACHE).then((c) => c.match(e.request).then((hit) =>
      // only a complete, successful answer is kept — never an error or a part
      hit || fetch(e.request).then((res) => { if (res.status === 200) c.put(e.request, res.clone()).catch(() => {}); return res; })
    )));
    return;
  }
  // app shell: network-first, fall back to the saved copy when offline. A page
  // also falls back when the network has not answered in 6 seconds. Scripts and
  // styles wait for the network: one served from the cache next to another
  // fresh from the server mixes two versions of the app, which breaks it.
  e.respondWith(new Promise((resolve) => {
    let done = false;
    const finish = (r) => { if (!done && r) { done = true; resolve(r); } };
    // Only a whole page may fall back to the app's shell; a script or stylesheet
    // that got a page instead breaks the app without a word. The shell is
    // app.html, not index.html: index.html is the public website, and a team
    // member offline wants the app she was in, not the shop window.
    const page = e.request.mode === 'navigate';
    const cached = () => caches.match(e.request).then((hit) => hit || (page ? caches.match('/app.html') : undefined));
    const timer = page ? setTimeout(() => cached().then(finish), 6000) : null;
    fetch(e.request).then((res) => {
      clearTimeout(timer);
      // An error page must never become the app the phone opens next time.
      if (res.ok && res.type === 'basic') {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
      }
      finish(res);
    }).catch(() => { clearTimeout(timer); cached().then((hit) => finish(hit || Response.error())); });
  }));
});
