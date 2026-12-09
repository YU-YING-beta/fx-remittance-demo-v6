/* DeclarEZ APP：離線快取。
   打開 APP 時同時向網路確認最新版：0.8 秒內拿到就用最新版；網路慢就先用手機上存好的版本立即開啟，
   背景繼續把最新版存起來，下次打開即為新版。確認時只在內容有變才下載整頁。其他檔案先用快取。 */
const V = 'fx-app-v4';
const SHELL = ['./', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
const QUICK = 800, SLOW = 10000;
self.addEventListener('install', e => {
  e.waitUntil(caches.open(V).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('fx-app-') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const wait = ms => new Promise(r => setTimeout(() => r(null), ms));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if(r.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/api/')) return;
  if(r.mode === 'navigate'){
    e.respondWith((async () => {
      const cache = await caches.open(V);
      const cached = await cache.match('./');
      const net = fetch(r, {cache:'no-cache'}).then(res => {
        if(res.ok) cache.put('./', res.clone());
        return res;
      });
      e.waitUntil(net.then(() => {}, () => {}));
      if(!cached){
        const res = await Promise.race([net.catch(() => null), wait(SLOW)]);
        return res || Response.error();
      }
      const res = await Promise.race([net.catch(() => null), wait(QUICK)]);
      return (res && res.ok) ? res : cached;
    })());
    return;
  }
  e.respondWith(caches.match(r).then(hit => hit || fetch(r).then(res => { if(res.ok){ const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; })));
});
