// The game, without any UI. A run is a state object S, changed in place by the functions below
// (the React page clones it first). ctx holds the loaded data: {P, byId, ST, RIV}.

export const OLD_MAX = 6;        // at most this many players whose career ended before 2000 in a run
export const RIVAL_WINDOW = 40;  // a famous rival this close in the order is brought straight in
export const NOW = new Date().getFullYear();

export const pairKey = (a, b) => (a < b ? a + '|' + b : b + '|' + a);

// opts.modes: the modes this game offers (players by default); opts.last: the group played last.
// Modes with nobody in them (e.g. women's football while women are archived) are left out, and so
// are rivalries naming someone who isn't in the game.
export function makeCtx(players, stats = {}, rivalries = [], opts = {}) {
  const byId = Object.fromEntries(players.map(p => [p.id, p]));
  const ctx = { P: players, byId, ST: stats, last: opts.last || 'fwd' };
  ctx.RIV = Object.fromEntries(rivalries.filter(r => byId[r.a] && byId[r.b]).map(r => [pairKey(r.a, r.b), r]));
  ctx.modes = (opts.modes || MODES).filter(m => m.key === 'all' || players.some(p => m.test(p, ctx)));
  return ctx;
}

// Fair face-offs: goalkeepers only face goalkeepers, defenders defenders, midfielders midfielders,
// forwards forwards. Women face women: attackers (forwards and midfielders) against each other,
// defenders and goalkeepers against each other.
// Peak teams work the same way: clubs face clubs, national teams face national teams, and women's
// teams face each other.
const GROUP = { Goalkeeper: 'gk', Defender: 'def', Midfielder: 'mid', Forward: 'fwd', Club: 'club', 'National team': 'nation' };
export const GNAME = {
  gk: 'goalkeepers', def: 'defenders', mid: 'midfielders', fwd: 'forwards',
  'w-att': "women's forwards and midfielders", 'w-def': "women's defenders and goalkeepers",
  club: 'club sides', nation: 'national teams', 'w-team': "women's teams",
};
export function grp(ctx, id) {
  const p = ctx.byId[id], g = GROUP[p.pos] || 'fwd';
  if (p.team) return p.w ? 'w-team' : g;
  return p.w ? (g === 'gk' || g === 'def' ? 'w-def' : 'w-att') : g;
}

// Modes: which players take part in a run.
export const MODES = [
  { key: 'all', label: 'All players', test: () => true },
  { key: 'today', label: 'Playing today', test: (p, c) => (c.ST[p.id]?.last ?? 0) >= NOW - 1 },
  { key: 'legends', label: 'Legends (debut before 2000)', test: (p, c) => (c.ST[p.id]?.first ?? 3000) < 2000 },
  { key: 'brarg', label: 'Brazil vs Argentina', test: p => p.country === 'Brazil' || p.country === 'Argentina' },
  { key: 'women', label: "Women's football", test: p => !!p.w },
  { key: 'gk', label: 'Goalkeepers only', test: p => p.pos === 'Goalkeeper' && !p.w },
  { key: 'def', label: 'Defenders only', test: p => p.pos === 'Defender' && !p.w },
  { key: 'mid', label: 'Midfielders only', test: p => p.pos === 'Midfielder' && !p.w },
  { key: 'fwd', label: 'Forwards only', test: p => p.pos === 'Forward' && !p.w },
];
export const TEAM_MODES = [
  { key: 'all', label: 'All teams', test: () => true },
  { key: 'clubs', label: 'Club sides', test: p => p.pos === 'Club' && !p.w },
  { key: 'nations', label: 'National teams', test: p => p.pos === 'National team' && !p.w },
  { key: 'women', label: "Women's teams", test: p => !!p.w },
];
export const modeOf = (k, ctx) => { const list = ctx?.modes || MODES; return list.find(m => m.key === k) || list[0]; };

const isFin = (ctx, id) => ctx.byId[id].score >= 11;
const isOld = (ctx, id) => (ctx.ST[id]?.last ?? NOW) < 2000;

export function shuffle(a, rand = Math.random) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const fresh = (mode = 'all') => ({
  queue: [], pair: null, champ: null, streak: 0, done: false, why: null, moved: null,
  riv: null, shown: [], beaten: [], mode, kind: null, kinds: [],
  out: [], outN: 0, stage: 0, stages: 0, // knocked out (latest first), how many, and stage n of N
});

// Switch to a group of players; a new group is a new stage of the run. Skipping can lead back to a
// group already played, which isn't a new stage. (Runs saved before `kinds` can have too high a stage.)
function setKind(S, k) {
  if (!k || k === S.kind) return;
  S.kind = k;
  S.kinds = [...new Set([...(S.kinds || []), k])];
  S.stage = Math.max(Math.min(S.stage || 0, S.stages || Infinity), S.kinds.length);
}

// A run: every recent player plus a few old ones, ordered from lowest career standing to highest
// (shuffled within a standing). The finale players (standing 11) always come last.
export function makeQueue(ctx, mode, rand = Math.random) {
  const m = modeOf(mode, ctx), pool = ctx.P.filter(p => m.test(p, ctx)), cap = mode === 'legends' ? Infinity : OLD_MAX;
  const old = shuffle(pool.filter(p => isOld(ctx, p.id) && p.score < 11), rand).slice(0, cap).map(p => p.id);
  const ids = pool.filter(p => !isOld(ctx, p.id) || p.score >= 11).map(p => p.id).concat(old);
  const q = ids.map(id => [id, ctx.byId[id].score, rand()]).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(x => x[0]);
  // Famous rivals: slot the weaker one in right before the stronger so they can meet. One rival of
  // a finale player goes last among the rest, ready to face them if they're still standing.
  const inQ = new Set(q), used = new Set(), fin = id => isFin(ctx, id);
  const riv = shuffle(Object.values(ctx.RIV), rand).filter(r => inQ.has(r.a) && inQ.has(r.b) && grp(ctx, r.a) === grp(ctx, r.b));
  const f = riv.find(r => fin(r.a) !== fin(r.b));
  if (f) {
    const x = fin(f.a) ? f.b : f.a;
    q.splice(q.indexOf(x), 1);
    q.splice(q.findIndex(fin), 0, x);
    used.add(x);
  }
  for (const r of riv) {
    if (fin(r.a) || fin(r.b) || used.has(r.a) || used.has(r.b)) continue;
    const [lo, hi] = q.indexOf(r.a) < q.indexOf(r.b) ? [r.a, r.b] : [r.b, r.a];
    q.splice(q.indexOf(lo), 1);
    q.splice(q.indexOf(hi), 0, lo);
    used.add(lo); used.add(hi);
  }
  return q;
}

// Next challenger for the champion, always of the same group: a famous rival if one is close in the
// order, else the first of the same group. The finale players wait till everyone else has played.
// null: nobody of that group is left.
export function choose(ctx, S, champ) {
  const q = S.queue, early = q.filter(id => !isFin(ctx, id)), g = S.kind || grp(ctx, champ);
  let pool = early.filter(id => grp(ctx, id) === g);
  if (!pool.length) pool = early.length ? [] : q.filter(id => grp(ctx, id) === g);
  if (!pool.length) return null;
  if (S.mode === 'brarg') {
    const other = pool.filter(id => ctx.byId[id].country !== ctx.byId[champ].country);
    if (other.length) pool = other;
  }
  const near = new Set(early.slice(0, RIVAL_WINDOW));
  return pool.find(id => near.has(id) && ctx.RIV[pairKey(champ, id)]) || pool[0];
}
function take(ctx, S, champ) {
  const c = choose(ctx, S, champ);
  if (c) S.queue.splice(S.queue.indexOf(c), 1);
  return c;
}

// The order groups are played in: everyone but the men's forwards first (in standing order), then the
// forwards, then the finale players.
export function order(ctx, S) {
  const q = S.queue, early = q.filter(id => !isFin(ctx, id));
  return [...early.filter(id => grp(ctx, id) !== ctx.last), ...early.filter(id => grp(ctx, id) === ctx.last), ...q.filter(id => isFin(ctx, id))];
}
export const nextKind = (ctx, S) => { const a = order(ctx, S)[0]; return a ? grp(ctx, a) : null; };

// A fresh pair: start the next group of players. Returns false when the run is over.
export function newPair(ctx, S) {
  S.champ = null; S.streak = 0; S.beaten = [];
  const q = S.queue, a = order(ctx, S)[0];
  if (!a) { S.done = true; return false; }
  q.splice(q.indexOf(a), 1);
  setKind(S, grp(ctx, a));
  let b = take(ctx, S, a);
  if (!b) { const k = nextKind(ctx, S); if (k) { setKind(S, k); b = take(ctx, S, a); } }
  if (!b) { S.done = true; S.champ = a; return false; }
  S.pair = [a, b];
  return true;
}

// "btw you know what": a famous moment for the pair on screen, or failing that one involving either
// player. Each is told once a run.
export function note(ctx, S) {
  const [a, b] = S.pair, seen = new Set(S.shown);
  const r = ctx.RIV[pairKey(a, b)] || Object.values(ctx.RIV).find(r => !seen.has(pairKey(r.a, r.b)) && (r.a === a || r.b === a || r.a === b || r.b === b));
  S.riv = r && !seen.has(pairKey(r.a, r.b)) ? pairKey(r.a, r.b) : null;
  if (S.riv) S.shown.push(S.riv);
}

// After a pick: a number on which the player NOT chosen is better than the one chosen.
const ATT = ['fwd', 'mid', 'w-att'];
const STATS = [ // key, label, groups it applies to, needed by both players to count
  { k: 'goals', label: 'league goals', g: ATT, ok: s => s.apps >= 50 },
  { k: 'intl', label: 'international goals', g: ATT, ok: s => s.caps >= 10 },
  { k: 'gpg', label: 'league goals per game', g: ['fwd', 'w-att'], ok: s => s.apps >= 100 },
  { k: 'caps', label: 'international caps', g: null, ok: s => s.caps >= 10 },
  { k: 'apps', label: 'league appearances', g: null, ok: s => s.apps >= 50 },
];
const val = (s, k) => (k === 'gpg' ? (s.apps ? s.goals / s.apps : null) : s[k]);
export function compare(ctx, win, lose) {
  if (ctx.byId[lose].team) return { type: 'team', win, lose };
  const a = ctx.ST[win] || {}, b = ctx.ST[lose] || {}, gw = grp(ctx, win), gl = grp(ctx, lose);
  let best = null, lead = null;
  for (const st of STATS) {
    if (st.g && !st.g.includes(gw) && !st.g.includes(gl)) continue;
    const W = val(a, st.k), L = val(b, st.k);
    if (W == null || L == null || !st.ok(a) || !st.ok(b)) continue;
    if ((st.k === 'goals' || st.k === 'intl') && Math.max(W, L) < 5) continue; // 2 to 1 isn't worth a note
    const edge = (L - W) / Math.max(W, st.k === 'gpg' ? 0.05 : 1);
    const c = { k: st.k, label: st.label, edge, w: W, l: L };
    if (edge > 0.02 && (!best || edge > best.edge)) best = c;
    if (edge < -0.02 && (!lead || edge < lead.edge)) lead = c;
  }
  if (best) return { type: 'edge', win, lose, ...best };
  if (lead) return { type: 'back', win, lose, ...lead };
  return { type: 'none', win, lose };
}

// Pick one side of the pair. The pick stays on; when they have beaten every player of their group,
// they take on the next group.
export function pick(ctx, S, side) {
  const win = S.pair[side], lose = S.pair[1 - side];
  S.why = compare(ctx, win, lose);
  S.moved = null;
  S.beaten = S.champ === win ? [...S.beaten, lose] : [lose];
  S.streak = S.champ === win ? S.streak + 1 : 1;
  S.champ = win;
  S.out = [lose, ...(S.out || [])].slice(0, 10);
  S.outN = (S.outN || 0) + 1;
  let c = take(ctx, S, win);
  if (!c) {
    const from = S.kind, to = nextKind(ctx, S);
    if (to) {
      setKind(S, to);
      c = take(ctx, S, win);
      if (c) S.moved = { id: win, from, to };
    }
  }
  if (c) { S.pair = side === 0 ? [win, c] : [c, win]; note(ctx, S); }
  else { S.done = true; S.riv = null; }
  return { win, lose };
}

export function skip(ctx, S) {
  S.why = null; S.moved = null;
  if (newPair(ctx, S)) note(ctx, S);
}

export function newRun(ctx, mode = 'all', rand = Math.random) {
  const S = fresh(modeOf(mode, ctx).key);
  S.queue = makeQueue(ctx, S.mode, rand);
  S.stages = new Set(S.queue.map(id => grp(ctx, id))).size;
  if (newPair(ctx, S)) note(ctx, S);
  return S;
}

// A saved run is usable if every player in it still exists.
export function valid(ctx, S) {
  return !!S && Array.isArray(S.queue) && S.queue.every(id => ctx.byId[id]) &&
    (S.done ? !S.champ || ctx.byId[S.champ] : Array.isArray(S.pair) && S.pair.every(id => ctx.byId[id]));
}

// Which photos can come up next, so they can be fetched before the click.
export function upcoming(ctx, S) {
  if (S.done || !S.pair) return [];
  const want = new Set(S.pair.map(id => choose(ctx, S, id)).filter(Boolean));
  const a = order(ctx, S).find(id => grp(ctx, id) !== S.kind);
  if (a) want.add(a);
  return [...want];
}

// Short name for messages: keeps particles ("van Dijk", "De Bruyne", "Di María", "van der Sar").
const SHORT = {
  'Ronaldo Nazário': 'Ronaldo', 'Cristiano Ronaldo': 'Ronaldo', 'Vinícius Júnior': 'Vinícius',
  'Carlos Alberto': 'Carlos Alberto', 'Roberto Carlos': 'Roberto Carlos', 'Júlio César': 'Júlio César',
  'Son Heung-min': 'Son', 'Park Ji-sung': 'Park', 'Kim Min-jae': 'Kim', 'Bala Devi': 'Bala Devi',
  'Caroline Graham Hansen': 'Graham Hansen', 'Alfredo Di Stéfano': 'Di Stéfano', 'Alisson Becker': 'Alisson',
};
const PARTICLE = /^(van|von|de|der|den|di|del|da|dos|ter|mac|le|la)$/i;
export function surname(name) {
  if (SHORT[name]) return SHORT[name];
  const w = name.split(' ');
  let i = w.length - 1;
  while (i > 1 && PARTICLE.test(w[i - 1])) i--;
  return w.slice(i).join(' ');
}
// What to call a player or team in short messages: "Messi", "Barcelona '09".
export const shortName = p => (p.team ? `${p.club} '${p.season.slice(-2)}` : surname(p.name));
export const fmtStat = (k, v) => (k === 'gpg' ? v.toFixed(2) : v.toLocaleString('en'));
