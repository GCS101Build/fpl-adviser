// What the app needs outside Claude: saving files, working offline and picking up a new plan.
window.claude = window.claude || {use: () => ({save: async ({filename, data}) => {
  const a = document.createElement('a'), u = URL.createObjectURL(data);
  a.href = u; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(u), 60000);
}})};
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
(() => {
  // a Home Screen app stays open in the background for days, so look for a new plan when it comes back
  const tag = () => fetch('data.json', {method: 'HEAD', cache: 'no-store'}).then((r) => r.ok ? r.headers.get('etag') || r.headers.get('last-modified') : null).catch(() => null);
  let have = null, left = 0;
  addEventListener('load', () => tag().then((t) => { have = t; }));
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { left = Date.now(); return; }
    if (!left || Date.now() - left < 300000) return;
    const t = await tag(); if (t && have && t !== have) location.reload(); else have = have || t;
  });
})();
// Alerts on the phone. The key pair is made here, and only the copied code ever leaves the phone.
if ('serviceWorker' in navigator && 'PushManager' in window && matchMedia('(display-mode: standalone)').matches) addEventListener('load', async () => {
  const get = () => { try { return JSON.parse(localStorage.alerts || '{}'); } catch { return {}; } }, set = (o) => { try { localStorage.alerts = JSON.stringify(o); } catch {} };
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const reg = await navigator.serviceWorker.ready;
  // off, waiting for the GitHub step, or on; and the last alert that reached this phone (written down by sw.js)
  const look = async () => {
    const s = await reg.pushManager.getSubscription(), ok = s && Notification.permission === 'granted'; let last = null;
    try { const r = await (await caches.open('alerts-log')).match('last'); if (r) last = await r.json(); } catch {}
    if (last && !(ok && last.to === s.endpoint)) last = null;
    return {s, last, is: !ok ? 'off' : last || get().done === s.endpoint ? 'on' : 'half'};
  };
  const share = document.getElementById('sb'); if (!share) return;
  const bell = document.createElement('button'); bell.id = 'bell';   bell.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10 20.500a2.200 2.200 0 0 0 4 0"/></svg><i></i>'; share.before(bell);
  const paint = async () => { const L = await look(); bell.className = L.is; bell.setAttribute('aria-label', {on: 'Alerts are on', half: 'Alerts need one more step', off: 'Alerts are off'}[L.is]); return L; };
  const css = document.createElement('style'); css.textContent = '#bell{display:grid;place-items:center;border:0;padding:0;background:none;color:inherit;width:28px;margin-right:4px;align-self:stretch;min-height:36px}#bell svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#bell{position:relative}#bell::before{content:"";position:absolute;inset:-4px -4px -4px -8px}#tr #sb{width:40px}header h1{white-space:nowrap}@media(max-width:440px){header h1{font-size:24px}#tr #rk{font-size:15px;padding:0 7px 0 12px;gap:5px}}#al h2{outline:none}#bell i{display:none;position:absolute;right:1px;top:9px;width:8px;height:8px;border-radius:4px;background:#ffb52e;box-shadow:0 0 0 2px #14171b}#bell.half i{display:block}#bell.on path{fill:currentColor}#bell.off{opacity:.62}#al .als{display:flex;align-items:center;gap:8px;margin:0 0 12px;color:#fff}#al .als::before{content:"";flex:none;width:8px;height:8px;border-radius:4px;background:#7d858c}#al .als.on::before{background:#35d07f}#al .als.half::before{background:#ffb52e}#al dl{margin:0 0 12px}#al dl div{display:flex;justify-content:space-between;gap:14px;padding:11px 0;border-top:.5px solid rgba(255,255,255,.16);font-size:15px}#al dt{font-weight:600;color:#fff}#al dd{margin:0;text-align:right;color:rgba(255,255,255,.62)}#al{border:0;padding:22px 20px 18px;margin:auto;width:min(360px,calc(100vw - 32px));border-radius:26px;color:#fff;background:rgba(18,24,28,.94);-webkit-backdrop-filter:blur(24px);backdrop-filter:blur(24px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.13),0 24px 60px rgba(0,0,0,.6);font:inherit}#al::backdrop{background:rgba(0,0,0,.55)}#al h2{margin:0 0 6px;font-size:22px;letter-spacing:-.02em}#al p,#al li{font-size:15px;line-height:1.4;color:rgba(255,255,255,.72)}#al p{margin:0 0 14px}#al ol{margin:0 0 16px;padding-left:20px}#al li{margin:0 0 6px}#al b{color:#fff}#al button,#al a{display:block;box-sizing:border-box;width:100%;padding:14px;margin-top:8px;border:0;border-radius:15px;font:600 16px/1.2 inherit;font-family:inherit;text-align:center;text-decoration:none;color:#fff;background:rgba(255,255,255,.13)}#al .go{background:#fff;color:#0b1013}#al .x{background:none;color:rgba(255,255,255,.6)}'; document.head.append(css);
  const box = document.createElement('dialog'); box.id = 'al'; document.body.append(box); let code = '';
  const on = (id, f) => { const e = box.querySelector(id); if (e) e.onclick = f; }, close = () => box.close();
  const start = async () => {
    const L = await paint(), t = (x) => new Date(x).toLocaleString('en-GB', {weekday: 'short', hour: '2-digit', minute: '2-digit'});
    box.innerHTML = '<h2 tabindex="-1" autofocus>Alerts</h2><p class="als"></p><dl><div><dt>Deadline</dt><dd>2 hours before</dd></div><div><dt>Plan</dt><dd>When it changes</dd></div><div><dt>Injuries</dt><dd>Your 15 and planned buys</dd></div><div><dt>Prices</dt><dd>Evenings, for your next moves</dd></div></dl><button class="go"></button><button class="x">Close</button>';
    const st = box.querySelector('.als'), go = box.querySelector('.go'); st.classList.add(L.is);
    st.textContent = L.is === 'off' ? (Notification.permission === 'denied' ? 'Blocked in iPhone Settings' : 'Off') : L.is === 'half' ? 'One step left, on GitHub' : L.last ? 'On. Last alert ' + t(L.last.at) : 'On';
    go.textContent = L.is === 'off' ? 'Turn on' : L.is === 'half' ? 'Finish' : 'Connect again'; if (L.is === 'on') go.className = 'x alx';
    on('.go,.alx', turnOn); box.querySelectorAll('.x').forEach((e) => { if (!e.classList.contains('alx')) e.onclick = close; });
  };
  const fail = (t) => { box.innerHTML = '<h2>Alerts are off</h2><p></p><button class="x">Close</button>'; box.querySelector('p').textContent = t; on('.x', close); };
  const turnOn = async () => {
    try {
      if (await Notification.requestPermission() !== 'granted') return fail('Allow them in iPhone Settings, under Notifications, FPL Adviser.');
      let k = get().key; if (!k) {
        const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
        k = {pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), prv: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d}; set({...get(), key: k});
        const s = await reg.pushManager.getSubscription(); if (s) await s.unsubscribe();
      }
      const raw = Uint8Array.from(atob(k.pub.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: raw});
      code = btoa(JSON.stringify({s: s.toJSON(), ...k})); finish(s.endpoint);
    } catch (e) { fail('The phone said: ' + (e && e.message || e)); }
  };
  const finish = (end) => {
    box.innerHTML = '<h2 tabindex="-1" autofocus>One last step</h2><ol><li>Copy the code.</li><li>Open GitHub. For Name, type <b>ALERTS</b>.</li><li>Paste the code under Secret, then <b>Add secret</b>.</li></ol><button class="go">Copy the code</button><a href="https://github.com/GCS101Build/fpl-adviser/settings/secrets/actions/new" target="_blank" rel="noopener">Open GitHub</a><button class="x">Done</button>';
    on('.go', async () => { const e = box.querySelector('.go'); try { await navigator.clipboard.writeText(code); e.textContent = 'Copied'; } catch { e.textContent = 'Could not copy. Try again'; } });
    on('.x', () => { set({...get(), done: end}); paint(); close(); });
  };
  bell.onclick = async () => { await start(); box.showModal(); };
  paint(); document.addEventListener('visibilitychange', () => { if (!document.hidden) paint(); });
});
