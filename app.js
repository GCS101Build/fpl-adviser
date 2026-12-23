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
