// 야 내려 — 오프라인용 서비스 워커
// 화면(index.html)은 인터넷 되면 항상 최신으로 받고, 안 되면 저장본으로 열림.
// 아이콘·글꼴 등은 한 번 받으면 저장해 두고 씀.
const CACHE = 'yn-v1.6';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon.png', './icon-192.png', './icon-maskable.png'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const fallback = req =>
  caches.match(req)
    .then(h => h || caches.match('./index.html'))
    .then(h => h || caches.match('./'));

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const isPage = req.mode === 'navigate' || (url.origin === location.origin && url.pathname.endsWith('.html'));

  if (isPage) {
    // 화면: 인터넷 우선(3.5초 넘게 걸리면 저장본) → 받은 건 저장
    e.respondWith(new Promise(resolve => {
      let done = false;
      const finish = r => { if (!done && r) { done = true; resolve(r); } };
      const net = fetch(req).then(r => {
        if (r && r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
        return r;
      });
      const timer = setTimeout(() => fallback(req).then(finish), 3500);
      net.then(r => { clearTimeout(timer); finish(r); })
         .catch(() => { clearTimeout(timer); fallback(req).then(h => finish(h || Response.error())); });
    }));
    return;
  }

  // 나머지(아이콘·글꼴 등): 저장본 우선, 없으면 받아서 저장
  e.respondWith(
    caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(req, cp)); }
      return r;
    }))
  );
});
