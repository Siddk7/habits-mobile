const CACHE = 'habits-mobile-v4';
// Relative paths, so this works wherever the app is hosted (e.g. /habits-mobile/).
const ASSETS = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

function putInCache(req, res) {
  const copy = res.clone();
  caches.open(CACHE).then(c => c.put(req, copy));
  return res;
}

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Only fonts and the chart library are cached from other sites. Everything else (JSONBin sync,
  // Airtable, ...) always goes straight to the network.
  const STATIC_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com', 'cdnjs.cloudflare.com'];

  // App files: network first so updates show up; the cached copy is the offline fallback.
  if (url.origin === self.location.origin) {
    e.respondWith(
      fetch(req)
        .then(res => (res.ok ? putInCache(req, res) : res))
        .catch(() => caches.match(req).then(hit =>
          hit || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error())))
    );
    return;
  }

  if (!STATIC_HOSTS.includes(url.hostname)) return;

  // Fonts and the chart library are versioned URLs: cache first.
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(res =>
      (res.ok || res.type === 'opaque') ? putInCache(req, res) : res))
  );
});
