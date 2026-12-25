import {readFileSync, writeFileSync, appendFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {check, line} from './rules.mjs';
// This repository's logs are public: never print the ALERTS secret or anything made from it.
const d = JSON.parse(readFileSync('data.json')), raw = existsSync('state.json') ? readFileSync('state.json', 'utf8') : '', old = raw ? JSON.parse(raw) : null;
let fpl; for (let i = 0; i < 3 && !fpl; i++) {
  try { const r = await fetch('https://fantasy.premierleague.com/api/bootstrap-static/', {headers: {'user-agent': 'Mozilla/5.0 (fpl-adviser alerts)'}, signal: AbortSignal.timeout(30000)}); if (r.ok) fpl = await r.json(); else console.log('FPL answered', r.status); } catch (e) { console.log('FPL did not answer'); }
  if (!fpl) await new Promise((ok) => setTimeout(ok, 5000));
}
if (!fpl) { console.log('::warning::No FPL data, so nothing was checked'); process.exit(0); }
const {out, state} = check(d, fpl, old, Date.now()); console.log('FPL read:', fpl.elements.length, 'players. Alerts due:', out.map((m) => m.title).join(' | ') || 'none');
let key = null; try { key = process.env.ALERTS ? JSON.parse(Buffer.from(process.env.ALERTS.trim(), 'base64').toString()) : null; } catch { console.log('::error::The ALERTS code is not readable. Copy it from the app again.'); process.exit(1); }
if (!key) console.log('No phone connected yet (no ALERTS secret)');
else {
  const push = (await import('web-push')).default, id = createHash('sha256').update(key.s.endpoint).digest('hex').slice(0, 12);
  if (state.phone !== id) { out.unshift({tag: 'hello', title: 'Alerts are on', body: `GW${d.plan.gw}: ${line(d.plan)}`, ttl: 86400}); state.phone = id; }
  push.setVapidDetails('https://gcs101build.github.io/fpl-adviser/', key.pub, key.prv);
  let failed = 0; for (const m of out) {
    try { await push.sendNotification(key.s, JSON.stringify(m), {TTL: m.ttl, urgency: 'high'}); console.log('sent:', m.title); }
    catch (e) { failed++; console.log(`::error::Not sent (${e.statusCode || 'no answer'}): ${m.title}` + ([404, 410].includes(e.statusCode) ? '. The phone has turned alerts off: set them up again in the app.' : '')); }
  }
  if (failed) process.exit(1);                    // the state is not saved, so the next run tries again
}
const now = JSON.stringify(state); if (now !== raw) { writeFileSync('state.json', now); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'changed=yes\n'); }
