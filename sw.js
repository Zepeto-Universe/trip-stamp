/* 여행 스탬프 - 오프라인용 보관 (앱 화면·지도 라이브러리·본 지도 조각만 보관해요. 일정 데이터는 앱이 따로 보관해요) */
const CACHE = 'tripstamp-1.6.0';
const TILES = 'tripstamp-tiles';
const CHARS = ['rabbit','cat','turtle','whale','jelly','star','dino','penguin','kid','girl','duck','santa'];
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png', 'icons/icon-180.png']
  .concat(CHARS.map(c => 'img/' + c + '.png'));

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('tripstamp-') && k !== CACHE && k !== TILES).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function trimTiles() {
  const c = await caches.open(TILES); const ks = await c.keys();
  for (let i = 0; i < ks.length - 600; i++) await c.delete(ks[i]);
}
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (/script\.google(usercontent)?\.com$/.test(url.hostname) || url.hostname === 'router.project-osrm.org' || /mapion/.test(url.hostname)) return;
  if (url.hostname === 'tile.openstreetmap.org') {          // 지도 조각: 새로 받고, 안 되면 보관본
    e.respondWith(fetch(req).then(r => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(TILES).then(c => c.put(req, cp)).then(trimTiles); } return r; })
      .catch(() => caches.open(TILES).then(c => c.match(req))));
    return;
  }
  if (/fonts\.(googleapis|gstatic)\.com$/.test(url.hostname) || url.hostname === 'cdnjs.cloudflare.com' || url.hostname === 'cdn.jsdelivr.net') {   // 글꼴·지도 라이브러리: 보관본 먼저
    e.respondWith(caches.open(CACHE).then(c => c.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok || r.type === 'opaque') c.put(req, r.clone()); return r; }))));
    return;
  }
  if (url.origin !== location.origin) return;
  if (req.mode === 'navigate' || url.pathname.endsWith('.html') || url.pathname.endsWith('/')) {
    e.respondWith(fetch(req).then(r => { const cp = r.clone(); caches.open(CACHE).then(c => c.put('index.html', cp)); return r; })
      .catch(() => caches.match('index.html')));
    return;
  }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); } return r; })));
});
