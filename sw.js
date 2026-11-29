// Service worker : l'appli s'ouvre même sans réseau (dernière version chargée).
// Stratégie « réseau d'abord » : les mises à jour arrivent toutes seules.
const CACHE = 'ma-cave-1.22.1';
const SHELL = ['./', './index.html', './styles.css', './app.js', './store.js', './storages.js', './lists.js', './pairing.js', './francemap.js', './config.js', './manifest.webmanifest', './icons/icon.svg'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return; // Supabase, polices : pas de cache ici
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }) // toujours vérifier auprès du serveur s'il y a plus récent
      .then((res) => { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); return res; })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./index.html'))),
  );
});
