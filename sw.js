// The app itself opens from the phone, and so does the last plan it saw.
const V = 'fpl-9c3d5c545b', DATA = 'fpl-data', SHELL = ["./", "index.html", "app.js", "share.js", "stadium.js", "three.min.js", "numbers.json", "shirt.json", "ground.json", "art.webp", "ground.webp", "kits.webp", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
// all or nothing: V is the fingerprint of these files, so a half-published update is refused and the version on the phone stays
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const L = SHELL.filter((u) => u !== './'), R = await Promise.all(L.map((u) => fetch(new Request(u, {cache: 'no-cache'})))); if (R.some((r) => !r.ok)) throw new Error('a file is missing');
  const B = await Promise.all(R.map((r) => r.clone().arrayBuffer())), all = new Uint8Array(B.reduce((n, b) => n + b.byteLength, 0)); let at = 0; B.forEach((b) => { all.set(new Uint8Array(b), at); at += b.byteLength; });
  const print = [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 10); if (V !== 'fpl-' + print) throw new Error('files from two versions');
  const c = await caches.open(V); await Promise.all(L.map((u, k) => c.put(u, R[k].clone()))); await c.put('./', R[L.indexOf('index.html')].clone()); await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('fpl-') && x !== V && x !== DATA).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
// the saved plan shows at once; a newer one is fetched behind it, and the page is told to show it
const whole = (t) => { try { const d = JSON.parse(t); return !!(d.plan && d.plan.gw && d.squad && d.squad.length && d.prices); } catch { return false; } };
const plan = async (q, tell) => {
  const c = await caches.open(DATA), old = await c.match('data.json'), was = old && await old.clone().text();
  const net = fetch(q).then(async (r) => {
    if (!r.ok) return r;
    const now = await r.clone().text(), bad = await c.match('bad');
    // never keep half a plan, or one that this app couldn't open
    if (now === was || !whole(now) || (bad && await bad.text() === now)) return r;
    await c.put('data.json', r.clone());
    if (old) (await self.clients.matchAll({type: 'window', includeUncontrolled: true})).forEach((w) => w.postMessage('plan'));
    return r;
  });
  if (!old) return net;
  tell(net.catch(() => {}));
  return old;
};
// the page says whether the plan opened: the last one that did is kept, and comes back if a newer one doesn't
self.addEventListener('message', (e) => { const m = e.data || {}; if (m.plan !== 'good' && m.plan !== 'bad') return; e.waitUntil((async () => {
  const c = await caches.open(DATA), now = await c.match('data.json'), run = now && await now.clone().json().then((d) => d.plan.run_at).catch(() => null), same = now && run === m.run;
  if (m.plan === 'good') { if (same) await c.put('good', now); return; }
  if (same) { await c.put('bad', now); const good = await c.match('good'); if (good) await c.put('data.json', good); else await c.delete('data.json'); }
  if (e.source) e.source.postMessage('back');
})()); });
self.addEventListener('fetch', (e) => {
  const q = e.request, u = new URL(q.url);
  if (q.method !== 'GET' || u.origin !== location.origin) return;
  if (u.pathname.endsWith('/data.json')) { e.respondWith(plan(q, (p) => e.waitUntil(p)).catch(() => fetch(q))); return; }
  e.respondWith(caches.open(V).then((c) => c.match(q, {ignoreSearch: true})).then((r) => r || fetch(q), () => fetch(q)));
});
self.addEventListener('push', (e) => { let m = {}; try { m = e.data.json(); } catch {} e.waitUntil(Promise.all([self.registration.showNotification(m.title || 'FPL Adviser', {body: m.body || '', tag: m.tag, icon: 'icon-192.png'}), note(m).catch(() => {})])); });
const note = async (m) => { const s = await self.registration.pushManager.getSubscription(); await (await caches.open('alerts-log')).put('last', new Response(JSON.stringify({at: Date.now(), title: m.title, on: m.on, to: s && s.endpoint}))); };
self.addEventListener('notificationclick', (e) => { e.notification.close(); e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then((c) => c.length ? c[0].focus() : self.clients.openWindow('./'))); });
