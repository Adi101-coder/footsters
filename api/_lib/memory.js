// In-memory stand-ins for the record_vote and leaderboard functions in supabase/migrations, for local
// development and tests. Same arguments, same results; gone when the process restarts.
const votes = [], tallies = new Map(), pairs = new Map(), countries = new Map(), daily = new Map(), presence = new Map();
const utcDay = t => new Date(t).toISOString().slice(0, 10);
const champLog = [];
const tally = id => { if (!tallies.has(id)) tallies.set(id, { w: 0, l: 0, r: 1500, c: 0 }); return tallies.get(id); };
// One Elo step, as elo_step in the SQL: the winner takes 24 * (1 - expected) from the loser.
function eloStep(w, l) {
  const a = tally(w), b = tally(l), d = 24 * (1 - 1 / (1 + 10 ** ((b.r - a.r) / 400)));
  a.r += d; b.r -= d;
}
const bump = (m, k, f) => m.set(k, f(m.get(k)));

function record_vote({ p_w, p_l, p_country, p_visitor, p_ip_hash, p_limit = 90, p_name }) {
  if (!p_w || !p_l || p_w === p_l) throw new Error('bad pick');
  const now = Date.now(), a = p_w < p_l ? p_w : p_l, key = a + '|' + (a === p_w ? p_l : p_w);
  const split = () => { const [aw, bw] = pairs.get(key) || [0, 0]; return p_w === a ? { w: aw, l: bw } : { w: bw, l: aw }; };
  if (votes.filter(v => v.ip_hash === p_ip_hash && v.t > now - 60000).length >= p_limit) return { ...split(), limited: true };
  votes.push({ w: p_w, l: p_l, c: p_country || '', u: p_visitor || '', name: p_name || '', ip_hash: p_ip_hash, t: now });
  bump(pairs, key, ([aw, bw] = [0, 0]) => (p_w === a ? [aw + 1, bw] : [aw, bw + 1]));
  tally(p_w).w++;
  tally(p_l).l++;
  eloStep(p_w, p_l);
  if (p_country) bump(countries, p_country, (n = 0) => n + 1);
  bump(daily, utcDay(now), (n = 0) => n + 1);
  return split();
}

function record_champion({ p_id, p_ip_hash, p_limit = 6 }) {
  if (!p_id) throw new Error('bad champion');
  const now = Date.now();
  if (champLog.filter(x => x.ip_hash === p_ip_hash && x.t > now - 60000).length >= p_limit) return { c: tallies.get(p_id)?.c || 0, limited: true };
  champLog.push({ ip_hash: p_ip_hash, t: now });
  return { c: ++tally(p_id).c };
}

function recent_votes({ p_limit = 100 } = {}) {
  return votes.slice(-p_limit).reverse().map(({ w, l, c, t, u, name }) => ({ w, l, c, t, u, name }));
}

function leaderboard({ p_visitor } = {}) {
  const now = Date.now();
  if (/^[a-z0-9]{6,16}$/.test(p_visitor || '')) presence.set(p_visitor, now);
  return {
    players: [...tallies].map(([id, x]) => ({ id, ...x })).sort((x, y) => y.r - x.r || y.w - x.w || (x.id < y.id ? -1 : 1)),
    countries: [...countries].map(([code, n]) => ({ code, n })).sort((x, y) => y.n - x.n || (x.code < y.code ? -1 : 1)).slice(0, 50),
    countryCount: countries.size,
    feed: recent_votes({ p_limit: 20 }),
    today: daily.get(utcDay(now)) || 0,
    total: [...daily.values()].reduce((s, n) => s + n, 0),
    online: [...presence.values()].filter(t => t > now - 5 * 60000).length,
  };
}

const FNS = { record_vote, record_champion, leaderboard, recent_votes };
export const memoryRpc = async (name, args) => FNS[name](args);
