import {readFileSync, writeFileSync, appendFileSync, existsSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {check, line} from './rules.mjs';
import {chosen, KIND} from './choices.mjs';
// This repository's logs are public: never print the ALERTS secret or anything made from it.
let raw = existsSync('state.json') ? readFileSync('state.json', 'utf8') : ''; const was = raw;
let key = null; try { key = process.env.ALERTS ? JSON.parse(Buffer.from(process.env.ALERTS.trim(), 'base64').toString()) : null; } catch { console.log('::error::The ALERTS code is not readable. Copy it from the app again.'); process.exit(1); }
if (!key) console.log('No phone connected yet (no ALERTS secret)');
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function once() {
  const d = JSON.parse(readFileSync('data.json')); let fpl;
  for (let i = 0; i < 3 && !fpl; i++) {
    try { const r = await fetch('https://fantasy.premierleague.com/api/bootstrap-static/', {headers: {'user-agent': 'Mozilla/5.0 (fpl-adviser alerts)'}, signal: AbortSignal.timeout(30000)}); if (r.ok) fpl = await r.json(); else console.log('FPL answered', r.status); } catch (e) { console.log('FPL did not answer'); }
    if (!fpl) await wait(5000);
  }
  if (!fpl) { console.log('::warning::No FPL data, so nothing was checked'); return {}; }
  const {out, state, due} = check(d, fpl, raw ? JSON.parse(raw) : null, Date.now()); console.log('FPL read:', fpl.elements.length, 'players. Alerts due:', out.map((m) => m.title).join(' | ') || 'none');
  let failed = 0;
  if (key) {
    const push = (await import('web-push')).default, id = createHash('sha256').update(key.s.endpoint).digest('hex').slice(0, 12);
    if (state.phone !== id) { out.unshift({tag: 'hello', title: 'Alerts are on', body: `GW${d.plan.gw}: ${line(d.plan)}`, ttl: 86400}); state.phone = id; }
    push.setVapidDetails('https://gcs101build.github.io/fpl-adviser/', key.pub, key.prv);
    const on = chosen(); for (const m of out) {
      if (KIND[m.tag] && !on.includes(KIND[m.tag])) { console.log('switched off:', m.title); continue; }
      try { await push.sendNotification(key.s, JSON.stringify(m), {TTL: m.ttl, urgency: 'high'}); console.log('sent:', m.title); }
      catch (e) { failed++; console.log(`::error::Not sent (${e.statusCode || 'no answer'}): ${m.title}` + ([404, 410].includes(e.statusCode) ? '. The phone has turned alerts off: set them up again in the app.' : '')); }
    }
  }
  if (!failed) raw = JSON.stringify(state);        // otherwise the next check tries again
  return {due, failed};
}
// GitHub starts this about once an hour, not on the dot. So when the reminder is less than 100 minutes away, stay and send it on time.
let r = await once(), end = Date.now() + 100 * 60e3;
while (key && r.due && r.due > Date.now() - 60e3 && r.due < end) {
  await wait(Math.min(5 * 60e3, Math.max(20e3, r.due - Date.now() + 2000)));
  try { execFileSync('git', ['pull', '-q', '--ff-only'], {timeout: 60000}); } catch { console.log('Could not look for a newer plan'); }
  r = await once(); if (!('due' in r)) break;
}
if (raw !== was) { writeFileSync('state.json', raw); if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'changed=yes\n'); }
if (r.failed) process.exitCode = 1;
