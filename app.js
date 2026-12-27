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
  // sw.js has a newer plan than the one on screen: before the first touch the page swaps by itself (at most once a minute), after it Guy taps when he's ready
  let touched = false; addEventListener('pointerdown', () => { touched = true; }, {capture: true, once: true});
  const SW = navigator.serviceWorker, once = (k, ms) => { try { if (Date.now() - (+sessionStorage[k] || 0) < ms) return false; sessionStorage[k] = Date.now(); return true; } catch { return false; } };
  const pill = () => { if (document.getElementById('np')) return; const b = document.createElement('button'); b.id = 'np'; b.textContent = 'New plan, tap to see it'; b.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(122px + env(safe-area-inset-top));z-index:60;border:0;border-radius:22px;min-height:44px;padding:0 20px;font:600 15px/1 -apple-system,system-ui,sans-serif;color:#06121f;background:#6cb6ff;box-shadow:0 8px 30px rgba(0,0,0,.5);white-space:nowrap'; b.onclick = () => location.reload(); document.body.append(b); };
  if (SW) SW.addEventListener('message', (e) => { if (e.data === 'back') location.reload(); else if (e.data === 'plan') { if (!touched && once('swap', 60000)) location.reload(); else pill(); } });
  // index.html says whether the plan opened
  window.planOK = (run) => { if (SW && SW.controller) SW.controller.postMessage({plan: 'good', run}); };
  window.planBad = () => { if (!SW || !SW.controller || !once('back', 60000)) return false; window.boot[0].then((d) => d.plan.run_at).catch(() => null).then((run) => SW.controller.postMessage({plan: 'bad', run})); return true; };
  addEventListener('load', () => tag().then((t) => { have = t; }));
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden) { left = Date.now(); return; }
    if (!left || Date.now() - left < 300000) return;
    const t = await tag(); if (t && have && t !== have) fetch('data.json', {cache: 'no-store'}).catch(() => {}); have = t || have;
  });
})();
// Alerts on the phone. The key pair is made here, and only the copied code ever leaves the phone.
// Which alerts he wants is kept in alerts/choices.json; the app hands a change to GitHub as a ready-filled issue, and .github/workflows/choices.yml saves it.
if ('serviceWorker' in navigator && 'PushManager' in window && matchMedia('(display-mode: standalone)').matches) addEventListener('load', async () => {
  const REPO = 'GCS101Build/fpl-adviser', KINDS = [['deadline', 'Deadline', 'Two hours before, with your plan'], ['plan', 'Plan changes', 'New transfer, captain or chip'], ['injuries', 'Injuries', 'Your 15 and planned buys'], ['prices', 'Price changes', 'Evenings, for your next moves']], ALL = KINDS.map((k) => k[0]);
  const get = () => { try { return JSON.parse(localStorage.alerts || '{}'); } catch { return {}; } }, set = (o) => { try { localStorage.alerts = JSON.stringify({...get(), ...o}); } catch {} };
  const b64 = (b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''), same = (a, b) => ALL.every((k) => a.includes(k) === b.includes(k));
  const reg = await navigator.serviceWorker.ready, share = document.getElementById('sb'); if (!share) return;
  // off, one step left on GitHub, waiting for a first alert to prove it works, or on; and the last alert that reached this phone (written down by sw.js)
  const look = async () => {
    const s = await reg.pushManager.getSubscription(), ok = s && Notification.permission === 'granted'; let last = null;
    try { const r = await (await caches.open('alerts-log')).match('last'); if (r) last = await r.json(); } catch {}
    if (last && !(ok && last.to === s.endpoint)) last = null;
    return {last, is: !ok ? 'off' : last ? 'on' : get().done === s.endpoint ? 'test' : 'half'};
  };
  const saved = async (last) => {
    let on = null; try { const r = await fetch(`https://api.github.com/repos/${REPO}/contents/alerts/choices.json`, {headers: {accept: 'application/vnd.github.raw+json'}, cache: 'no-store', signal: AbortSignal.timeout(4000)}); if (r.ok) on = (await r.json()).on; } catch {}
    const g = get(); if (last && last.on && last.at > (g.asked || 0)) on = last.on;
    on = on || g.on || ALL; set({on}); return on;
  };
  const bell = document.createElement('button'); bell.id = 'bell'; bell.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6.500 16.500V11a5.500 5.500 0 0 1 11 0v5.500l1.500 1.500H5zM10 20.500a2.200 2.200 0 0 0 4 0"/></svg><i></i>'; share.before(bell);
  const css = document.createElement('style'); css.textContent = `#bell{position:relative;display:grid;place-items:center;border:0;padding:0;background:none;color:inherit;width:28px;margin-right:4px;align-self:stretch;min-height:36px}#bell::before{content:"";position:absolute;inset:-4px -4px -4px -8px}#bell svg{width:19px;height:19px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}#bell i{display:none;position:absolute;right:1px;top:9px;width:8px;height:8px;border-radius:4px;background:#ffb52e;box-shadow:0 0 0 2px #14171b}#bell.half i,#bell.test i{display:block}#bell.on path{fill:currentColor}#bell.off{opacity:.62}
#tr #sb{width:40px}header h1{white-space:nowrap}@media(max-width:440px){header h1{font-size:24px}#tr #rk{font-size:15px;padding:0 7px 0 12px;gap:5px}}
#al{position:fixed;inset:auto 0 0;margin:0 auto;width:100%;max-width:480px;box-sizing:border-box;border:0;padding:0 20px calc(22px + env(safe-area-inset-bottom));border-radius:32px 32px 0 0;color:#f5f5f7;background:#141517;box-shadow:inset 0 .5px 0 rgba(255,255,255,.18),0 -20px 60px rgba(0,0,0,.5);font:inherit;outline:none;touch-action:pan-x}
#al[open]{animation:alup .46s cubic-bezier(.2,.9,.25,1)}#al::backdrop{background:rgba(0,0,0,.5);animation:alin .3s}@keyframes alup{from{transform:translateY(100%)}}@keyframes alin{from{opacity:0}}
#al .agr{width:36px;height:5px;border-radius:3px;background:rgba(255,255,255,.28);margin:8px auto 10px}
#al .ahd{display:flex;align-items:center;justify-content:space-between}#al h2{margin:0;padding:0;color:#f5f5f7;font-size:26px;font-weight:700;letter-spacing:-.025em;outline:none}
#al .acl{display:grid;place-items:center;width:32px;height:32px;padding:0;border:0;border-radius:16px;background:rgba(255,255,255,.12);color:rgba(255,255,255,.7)}#al .acl svg{width:14px;height:14px;stroke:currentColor;stroke-width:2.6;stroke-linecap:round}
#al .als{margin:2px 0 16px;font-size:14px;color:rgba(245,245,247,.6)}#al .als::before{content:"";display:inline-block;width:8px;height:8px;border-radius:4px;margin-right:7px;background:#7d858c}#al .als.on::before{background:#30d158}#al .als.half::before,#al .als.test::before{background:#ffb52e}
#al .acd{border-radius:20px;background:#212226;overflow:hidden}#al label,#al .arw{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:12px 14px 12px 16px;min-height:40px;position:relative}#al .acd>*+*::before{content:"";position:absolute;top:0;left:16px;right:0;height:.5px;background:rgba(255,255,255,.13)}
#al .acd b{display:block;font-size:16px;font-weight:600;letter-spacing:-.01em}#al .acd small{display:block;margin-top:2px;font-size:13px;color:rgba(245,245,247,.55)}
#al input{-webkit-appearance:none;appearance:none;flex:none;width:51px;height:31px;margin:0;border-radius:16px;background:rgba(255,255,255,.18);position:relative;transition:background .22s;cursor:pointer}#al input::after{content:"";position:absolute;top:2px;left:2px;width:27px;height:27px;border-radius:14px;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.3);transition:transform .26s cubic-bezier(.2,.9,.25,1)}#al input:checked{background:#30d158}#al input:checked::after{transform:translateX(20px)}#al input:focus-visible{outline:2px solid #6cb6ff;outline-offset:2px}#al input:disabled{opacity:.45}
#al .abt{display:block;box-sizing:border-box;width:100%;height:50px;margin:14px 0 0;padding:0 16px;border:0;border-radius:25px;font-family:inherit;font-weight:600;font-size:16px;line-height:50px;text-align:center;text-decoration:none;background:#f5f5f7;color:#0b0b0d}#al .abt.q{background:rgba(255,255,255,.13);color:#f5f5f7}#al .abt[hidden]{display:none}#al .abt:active{transform:scale(.98)}
#al .aft{display:block;margin:12px auto -6px;padding:8px 14px;border:0;background:none;font:inherit;font-size:13px;color:rgba(245,245,247,.5)}#al .n{flex:none;display:grid;place-items:center;width:26px;height:26px;border-radius:13px;background:rgba(255,255,255,.13);font-size:14px;font-weight:600}#al .arw{justify-content:flex-start}#al p{margin:0 0 4px;font-size:15px;line-height:1.4;color:rgba(245,245,247,.7)}`; document.head.append(css);
  const paint = async () => { const L = await look(); bell.className = L.is; bell.setAttribute('aria-label', {on: 'Alerts are on', half: 'Alerts need one more step', test: 'Alerts are not confirmed yet', off: 'Alerts are off'}[L.is]); return L; };
  const box = document.createElement('dialog'); box.id = 'al'; document.body.append(box); let code = '';
  const $ = (q) => box.querySelector(q), page = (title, body) => { box.innerHTML = `<div class="agr"></div><div class="ahd"><h2 tabindex="-1" autofocus>${title}</h2><button class="acl" aria-label="Close"><svg viewBox="0 0 14 14"><path d="M2 2l10 10M12 2L2 12"/></svg></button></div>${body}`; $('.acl').onclick = () => box.close(); };
  const when = (x) => new Date(x).toLocaleString('en-GB', {weekday: 'short', hour: '2-digit', minute: '2-digit'});
  const main = async () => {
    const L = await paint(), live = L.is === 'on' || L.is === 'test', g = get(); let now = g.on || ALL, want = g.want || now;
    page('Alerts', `<p class="als ${L.is}"></p><div class="acd">${KINDS.map(([k, a, b]) => `<label><span><b>${a}</b><small>${b}</small></span><input type="checkbox" role="switch" data-k="${k}" aria-label="${a}"></label>`).join('')}</div><button class="abt ago"></button><a class="abt asv" target="_blank" rel="noopener">Save on GitHub</a><button class="aft">Reconnect this phone</button>`);
    const sw = [...box.querySelectorAll('input')], draw = () => {
      const dirty = live && !same(want, now), sent = dirty && get().asked && get().want && same(want, get().want);
      sw.forEach((e) => { e.checked = want.includes(e.dataset.k); e.disabled = !live; });
      $('.als').textContent = L.is === 'off' ? (Notification.permission === 'denied' ? 'Blocked in iPhone Settings' : 'Off') : L.is === 'half' ? 'One step left, on GitHub' : sent ? 'Waiting for GitHub' : L.last ? 'On. Last alert ' + when(L.last.at) : 'Not confirmed yet';
      $('.als').className = 'als ' + (sent ? 'half' : L.is); $('.ago').hidden = live; $('.ago').textContent = L.is === 'half' ? 'Finish' : 'Turn on'; $('.asv').hidden = !dirty && L.is !== 'test'; $('.asv').textContent = sent ? 'Open GitHub again' : dirty ? 'Save on GitHub' : 'Send a test alert'; $('.aft').hidden = !live;
      const pick = ALL.filter((k) => want.includes(k)).join(', ') || 'none'; $('.asv').href = `https://github.com/${REPO}/issues/new?title=${encodeURIComponent('Alerts: ' + pick)}&body=${encodeURIComponent('Tap Create. Your phone gets a confirmation within about a minute.')}`;
    };
    sw.forEach((e) => { e.onchange = () => { want = ALL.filter((k) => k === e.dataset.k ? e.checked : want.includes(k)); set({want: undefined, asked: undefined}); draw(); }; });
    $('.asv').onclick = () => { set({want, asked: Date.now()}); setTimeout(draw, 400); }; $('.ago').onclick = $('.aft').onclick = turnOn; draw();
    if (live) saved(L.last).then((on) => { if (!$('.als')) return; const kept = same(want, now); now = on; if (get().want && same(get().want, now)) set({want: undefined, asked: undefined}); if (kept && !get().want) want = now; draw(); });
  };
  const fail = (t) => { page('Alerts are off', '<p></p>'); $('p').textContent = t; };
  const turnOn = async () => {
    try {
      if (await Notification.requestPermission() !== 'granted') return fail('Allow them in iPhone Settings, under Notifications, FPL Adviser.');
      let k = get().key; if (!k) {
        const pair = await crypto.subtle.generateKey({name: 'ECDSA', namedCurve: 'P-256'}, true, ['sign', 'verify']);
        k = {pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)), prv: (await crypto.subtle.exportKey('jwk', pair.privateKey)).d}; set({key: k});
        const s = await reg.pushManager.getSubscription(); if (s) await s.unsubscribe();
      }
      const raw = Uint8Array.from(atob(k.pub.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
      const s = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({userVisibleOnly: true, applicationServerKey: raw});
      code = btoa(JSON.stringify({s: s.toJSON(), ...k})); finish(s.endpoint, (await look()).last);
    } catch (e) { fail('The phone said: ' + (e && e.message || e)); }
  };
  const finish = (end, had) => {
    page('Connect GitHub', `<p class="als half">One time only</p><div class="acd">${['Copy the code, then open GitHub', 'Name: type <b style="display:inline">ALERTS</b>', 'Secret: paste the code, then <b style="display:inline">Add secret</b>'].map((t, i) => `<div class="arw"><span class="n">${i + 1}</span><span>${t}</span></div>`).join('')}</div><button class="abt ago">Copy the code</button><a class="abt q" href="https://github.com/${REPO}/settings/secrets/actions${had ? '' : '/new'}" target="_blank" rel="noopener">Open GitHub</a><button class="abt q adn">Done</button>`);
    $('.ago').onclick = async () => { const e = $('.ago'); try { await navigator.clipboard.writeText(code); e.textContent = 'Copied'; } catch { e.textContent = 'Could not copy. Try again'; } };
    $('.adn').onclick = () => { set({done: end}); main(); };
  };
  box.addEventListener('click', (e) => { if (e.target === box && e.clientY < box.getBoundingClientRect().top) box.close(); });
  let y0 = null; box.addEventListener('touchstart', (e) => { y0 = e.touches[0].clientY; }, {passive: true}); box.addEventListener('touchend', (e) => { if (y0 != null && e.changedTouches[0].clientY - y0 > 90) box.close(); y0 = null; });
  bell.onclick = async () => { await main(); box.showModal(); };
  paint(); document.addEventListener('visibilitychange', () => { if (!document.hidden) { paint(); if (box.open && $('.asv')) main(); } });
});
