// The app itself opens from the phone, and so does the last plan it saw.
const V = 'fpl-f71c5e182f', DATA = 'fpl-data', SHELL = ["./", "index.html", "app.js", "share.js", "stadium.js", "three.min.js", "numbers.json", "shirt.json", "ground.json", "art.webp", "ground.webp", "kits.webp", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener('install', (e) => e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL.map((u) => new Request(u, {cache: 'no-cache'})))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('fpl-') && x !== V && x !== DATA).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
// the saved plan shows at once; a newer one is fetched behind it, and the page is told to show it
const plan = async (q, tell) => {
  const c = await caches.open(DATA), old = await c.match('data.json'), was = old && await old.clone().text();
  const net = fetch(q).then(async (r) => { if (r.ok) { const now = await r.clone().text(); if (now !== was) { await c.put('data.json', r.clone()); if (old) (await self.clients.matchAll({type: 'window', includeUncontrolled: true})).forEach((w) => w.postMessage('plan')); } } return r; });
  if (!old) return net;
  tell(net.catch(() => {}));
  return old;
};
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/data.json')) { e.respondWith(plan(q, (p) => e.waitUntil(p))); return; }
  e.respondWith(caches.open(V).then((c) => c.match(q, {ignoreSearch: true})).then((r) => r || fetch(q)));
});
self.addEventListener('push', (e) => { let m = {}; try { m = e.data.json(); } catch {} e.waitUntil(Promise.all([self.registration.showNotification(m.title || 'FPL Adviser', {body: m.body || '', tag: m.tag, icon: 'icon-192.png'}), note(m).catch(() => {})])); });
const note = async (m) => { const s = await self.registration.pushManager.getSubscription(); await (await caches.open('alerts-log')).put('last', new Response(JSON.stringify({at: Date.now(), title: m.title, on: m.on, to: s && s.endpoint}))); };
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((c) => c.length ? c[0].focus() : self.clients.openWindow('./'))); });
