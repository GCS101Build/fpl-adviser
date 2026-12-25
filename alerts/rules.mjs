// What is worth an alert. No network here, so it can be tested: (plan, FPL data, last state, time) -> messages and the new state.
const H = 3600e3, clock = (t) => new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Copenhagen', hour: '2-digit', minute: '2-digit'}).format(t);
const hour = (t) => +new Intl.DateTimeFormat('en-GB', {timeZone: 'Europe/Copenhagen', hour: '2-digit', hourCycle: 'h23'}).format(t);
const day = (t) => new Date(t - 6 * H).toISOString().slice(0, 10);          // one "night" runs past midnight
const bare = (n) => n.replace(/ \([A-Z]{3}\)$/, ''), say = (n) => bare(n).replace(/^[A-Z]\.(?=[A-Z])/, '');
export const move = (p) => !p.in ? 'Make no transfer' : `Buy ${say(p.in)}, sell ${say(p.out)}`;
export const line = (p) => [move(p), p.chip && p.chip !== 'None' ? `play the ${p.chip}` : '', `${say(p.captain)} captain`].filter(Boolean).join(', ') + '.';
const fit = (e) => e.status === 'a' ? 100 : e.chance_of_playing_next_round ?? 0;
export function check(d, fpl, old, now) {
  const p = d.plan, out = [], S = {...(old || {})}, first = !old || !old.plan;
  const next = fpl.events.find((e) => Date.parse(e.deadline_time) > now), D = next ? Date.parse(next.deadline_time) : 0, live = next && p.gw === next.id;
  const code = Object.fromEntries(fpl.teams.map((t) => [t.id, t.short_name])), team = {...(d.teams || {}), ...Object.fromEntries(d.squad.map((x) => [x.name, x.team]))};
  const find = (n) => { const m = fpl.elements.filter((e) => e.web_name === bare(n) && (!team[n] || code[e.team] === team[n])); return m.length === 1 ? m[0] : null; };
  // 1. the plan changed
  const sig = JSON.stringify([p.gw, p.out, p.in, p.chip, p.captain]);
  if (!first && sig !== S.plan && Date.parse(p.deadline_utc) > now) {
    const same = JSON.parse(S.plan)[0] === p.gw; out.push({tag: 'plan', title: same ? `GW${p.gw} plan changed` : `GW${p.gw} plan is ready`, body: line(p), ttl: 12 * 3600});
  }
  S.plan = sig;
  // 2. the deadline, about two hours before
  if (next && D - now <= 2.03 * H && D - now >= .25 * H && S.deadline !== next.id) {
    out.push({tag: 'deadline', title: `GW${next.id} closes at ${clock(D)}`, body: live ? line(p) : 'Check your team. The plan in the app is for another gameweek.', ttl: Math.round((D - now) / 1000)}); S.deadline = next.id;
  }
  // 3. injuries: his fifteen and the players the plan wants
  const moves = ((d.route || {}).moves || []).filter((m) => m.gw <= p.gw + 2), mine = d.squad.map((x) => x.name), want = [...new Set([p.in, ...moves.map((m) => m.in)].filter(Boolean))].filter((n) => !mine.includes(n));
  const was = S.fit || {}, is = {}, bad = [], good = [];
  for (const n of [...mine, ...want]) {
    const e = find(n); if (!e) continue; const v = is[n] = fit(e), w = was[n];
    if (w == null) continue;
    if (v < w) bad.push([say(n), e.status === 's' ? 'suspended' : v ? `${v}% to play` : 'out', e.news || '']); else if (v === 100 && w < 100) good.push(say(n));
  }
  S.fit = is;
  if (bad.length) out.push({tag: 'fit', title: bad.length === 1 ? `${bad[0][0]}: ${bad[0][1]}` : `${bad.length} players now in doubt`, body: bad.length === 1 ? bad[0][2] || 'FPL has flagged him.' : bad.map((b) => `${b[0]} ${b[1]}`).join(', ') + '.', ttl: 12 * 3600});
  if (good.length) out.push({tag: 'fit-ok', title: good.length === 1 ? `${good[0]} is available again` : 'Available again', body: good.length === 1 ? 'FPL has cleared him to play.' : good.join(', ') + '.', ttl: 12 * 3600});
  // 4. a price about to change tonight, for a player in this gameweek's move or the next one's
  const h = hour(now), tonight = day(now);
  if (h >= 20 || h < 1) {
    const soon = moves.filter((m) => m.gw <= p.gw + 1), done = S.price && S.price.night === tonight ? S.price.names : [], hits = [];
    for (const [n, up] of [...new Map([...(p.in ? [[p.in, 1]] : []), ...soon.map((m) => [m.in, 1]), ...soon.map((m) => [m.out, -1])])]) {
      const e = find(n), q = e && (e.price_change_projections || []).find((x) => x.offset === 0);
      if (!e || e.price_change_calibrating || done.includes(n) || !(up * +e.price_change_percent >= 100 || q && Math.abs(q.likelihood) >= 4 && up * +q.projected_percent >= 100)) continue;
      hits.push([n, `${say(n)} £${(e.now_cost / 10).toFixed(1)}m → £${((e.now_cost + up) / 10).toFixed(1)}m`]);
    }
    if (hits.length) { out.push({tag: 'price', title: 'Likely price change at 01:00', body: hits.map((x) => x[1]).join(', ') + '.', ttl: 4 * 3600}); S.price = {night: tonight, names: [...done, ...hits.map((x) => x[0])]}; }
  }
  return {out: first ? [] : out, state: S, due: next && S.deadline !== next.id ? D - 2.03 * H : null};
}
