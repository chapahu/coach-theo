/* Coach Théo : lecture hors connexion. La page et ses fichiers sont gardés en cache ; en ligne, on prend
   toujours la dernière version (réseau d'abord), hors connexion la dernière reçue. Les données (sport.json,
   API GitHub) ne passent pas par ici : la page garde la dernière version reçue dans localStorage. */
const CACHE = "coach-theo-v2";
const FILES = ["./", "index.html", "style.css", "coach-theo.css", "app.js", "run.js", "renfo.js", "renfo-fig.js", "manifest.webmanifest",
  "fonts/outfit.woff2", "fonts/figtree.woff2", "icon-180.png", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // l'API GitHub passe directement
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match("index.html"))));
});
