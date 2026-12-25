// Which alerts he wants. Run on its own (by choices.yml) it saves a choice made in the app, handed over as an issue title, and confirms it on the phone.
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
export const NAMES = {deadline: 'Deadline', plan: 'Plan changes', injuries: 'Injuries', prices: 'Price changes'}, KIND = {deadline: 'deadline', plan: 'plan', fit: 'injuries', 'fit-ok': 'injuries', price: 'prices'};
const FILE = 'alerts/choices.json';
export const chosen = () => { try { return JSON.parse(readFileSync(FILE)).on; } catch { return Object.keys(NAMES); } };
export const read = (title) => { const w = title.replace(/^Alerts:/, '').split(',').map((x) => x.trim()); if (w.length === 1 && w[0] === 'none') return []; return w.length && w.every((x) => NAMES[x]) ? Object.keys(NAMES).filter((k) => w.includes(k)) : null; };
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] === 'save') { const on = read(process.env.TITLE || ''); if (!on) { console.log('Not a choice I know'); process.exit(1); } writeFileSync(FILE, JSON.stringify({on}).replace(/:/, ': ').replace(/,/g, ', ') + '\n'); }
  else {
    // the last line printed is posted on the issue: plain words, nothing from the secret
    const on = chosen(), words = on.map((k) => NAMES[k]).join(', '); let say = 'Saved, and confirmed on the phone.';
    try {
      const k = JSON.parse(Buffer.from((process.env.ALERTS || '').trim(), 'base64').toString()), push = (await import('web-push')).default; push.setVapidDetails('https://gcs101build.github.io/fpl-adviser/', k.pub, k.prv);
      await push.sendNotification(k.s, JSON.stringify({tag: 'choices', title: on.length ? 'Alerts saved' : 'Alerts are off', body: on.length ? words + '.' : 'You can turn them back on in the app.', on}), {TTL: 86400, urgency: 'high'});
    } catch (e) { say = !process.env.ALERTS ? 'Saved, but no phone is connected yet: the ALERTS code is missing.' : `Saved, but the phone could not be reached (${e.statusCode || 'the ALERTS code is not readable'}). Use Reconnect this phone in the app.`; }
    console.log(say);
  }
}
