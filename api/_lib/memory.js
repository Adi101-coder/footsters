// In-memory stand-ins for the record_vote and leaderboard functions in supabase/migrations, for local
// development and tests. Same arguments, same results; gone when the process restarts.
const votes = [], tallies = new Map(), pairs = new Map(), countries = new Map(), daily = new Map(), presence = new Map();
const utcDay = t => new Date(t).toISOString().slice(0, 10);
const bump = (m, k, f) => m.set(k, f(m.get(k)));

function record_vote({ p_w, p_l, p_country, p_visitor, p_ip_hash, p_limit = 90 }) {
  if (!p_w || !p_l || p_w === p_l) throw new Error('bad pick');
  const now = Date.now(), a = p_w < p_l ? p_w : p_l, key = a + '|' + (a === p_w ? p_l : p_w);
  const split = () => { const [aw, bw] = pairs.get(key) || [0, 0]; return p_w === a ? { w: aw, l: bw } : { w: bw, l: aw }; };
  if (votes.filter(v => v.ip_hash === p_ip_hash && v.t > now - 60000).length >= p_limit) return { ...split(), limited: true };
  votes.push({ w: p_w, l: p_l, c: p_country || '', u: p_visitor || '', ip_hash: p_ip_hash, t: now });
  bump(pairs, key, ([aw, bw] = [0, 0]) => (p_w === a ? [aw + 1, bw] : [aw, bw + 1]));
  bump(tallies, p_w, (x = { w: 0, l: 0 }) => ({ ...x, w: x.w + 1 }));
  bump(tallies, p_l, (x = { w: 0, l: 0 }) => ({ ...x, l: x.l + 1 }));
  if (p_country) bump(countries, p_country, (n = 0) => n + 1);
  bump(daily, utcDay(now), (n = 0) => n + 1);
  return split();
}

function leaderboard({ p_visitor } = {}) {
  const now = Date.now();
  if (/^[a-z0-9]{6,16}$/.test(p_visitor || '')) presence.set(p_visitor, now);
  return {
    players: [...tallies].map(([id, x]) => ({ id, ...x })).sort((x, y) => y.w - x.w || x.l - y.l || (x.id < y.id ? -1 : 1)),
    countries: [...countries].map(([code, n]) => ({ code, n })).sort((x, y) => y.n - x.n || (x.code < y.code ? -1 : 1)).slice(0, 50),
    feed: votes.slice(-20).reverse().map(({ w, l, c, t, u }) => ({ w, l, c, t, u })),
    today: daily.get(utcDay(now)) || 0,
    total: [...daily.values()].reduce((s, n) => s + n, 0),
    online: [...presence.values()].filter(t => t > now - 60000).length,
  };
}

const FNS = { record_vote, leaderboard };
export const memoryRpc = async (name, args) => FNS[name](args);
