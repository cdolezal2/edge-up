// Offline cache so the installed app works without a connection (network first, cache as fallback).
const CACHE = 'cc-v39';
const FILES = ['./', 'index.html', 'css/style.css', 'css/games.css', 'js/core.js', 'js/engine.js', 'js/explain.js', 'js/app.js', 'js/roulette.js', 'js/craps.js', 'js/poker-eval.js', 'js/holdem.js', 'js/threecard.js', 'js/baccarat.js', 'js/vp-engine.js', 'js/videopoker.js', 'js/daily.js', 'js/counting.js', 'js/shoesim.js', 'js/journey.js', 'js/sidebets.js', 'js/guides.js', 'js/drills.js', 'js/lobby.js', 'manifest.webmanifest', 'icon.svg', 'favicon.ico'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== self.location.origin) return;
  // Always check the server for a newer copy (never a stale browser-cache hit), fall back to the offline cache.
  const fresh = e.request.mode === 'navigate' ? fetch(e.request) : fetch(e.request, { cache: 'no-cache' });
  e.respondWith(fresh.then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
