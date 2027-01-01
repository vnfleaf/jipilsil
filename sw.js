// 앱 화면 파일을 휴대폰에 두어 인터넷 없이도 켜지게 한다. 원고는 여기에 담지 않는다
const V = 'jipilsil-10', CORE = ['./', 'index.html', 'm.css', 'm.js', 'go.js', 'code.js', 'fonts/marks.otf', 'pc/', 'pc/core.js', 'pc/style.css', 'pc/undo.js', 'pc/app.js', 'pc/typing.js', 'pc/check.js', 'pc/chat.js', 'pc/boot.js', 'pc/icons.js', 'pc/qr.js', 'drive.js', 'icons.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'fonts/PretendardVariable.woff2', 'fonts/gowun.css'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(CORE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('jipilsil-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
const page = u => /\/pc\//.test(u.pathname) ? 'pc/' : './';
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  if (/\/fonts\/|\.png$/.test(u.pathname)) return e.respondWith(caches.open(V).then(async c => await c.match(e.request, { ignoreSearch: true }) || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; })));
  e.respondWith((async () => { const c = await caches.open(V); try { const r = await fetch(e.request, { signal: AbortSignal.timeout(4000), cache: 'no-cache' }); if (r.ok) c.put(e.request.mode === 'navigate' ? page(u) : e.request, r.clone()); return r; } catch { return await c.match(e.request.mode === 'navigate' ? page(u) : e.request, { ignoreSearch: true }) || Response.error(); } })());
});
