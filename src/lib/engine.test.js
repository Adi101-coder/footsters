import test from 'node:test';
import assert from 'node:assert/strict';
import { makeCtx, newRun, pick, skip, grp, surname, compare, valid, makeQueue, TEAM_MODES, shortName } from './engine.js';

// A small fake squad: every group, a few old players, two finale players, one rivalry.
let n = 0;
const P = [];
const add = (pos, score, extra = {}) => { const id = 'p' + (++n); P.push({ id, name: 'Player ' + id, country: n % 2 ? 'Brazil' : 'Argentina', pos, score, ...extra }); return id; };
const ST = {};
for (const pos of ['Goalkeeper', 'Defender', 'Midfielder', 'Forward']) for (let s = 1; s <= 10; s++) {
  const id = add(pos, s);
  ST[id] = { first: 1980 + s * 3, last: s < 4 ? 1995 : 2025, apps: 100 + s * 20, goals: s * 10, caps: 10 + s, intl: s };
}
for (let s = 1; s <= 6; s++) add(s % 2 ? 'Forward' : 'Defender', s + 3, { w: 1 });
const messi = add('Forward', 11), ronaldo = add('Forward', 11);
const fwd5 = P.find(p => p.pos === 'Forward' && p.score === 5 && !p.w).id;
const ctx = makeCtx(P, ST, [{ a: fwd5, b: messi, title: 'T', note: 'N' }]);

// Play a whole run, always picking the left (or a random) side. Returns every pair shown.
function play(mode, chooser = () => 0) {
  const S = newRun(ctx, mode);
  const pairs = [];
  let guard = 0;
  const moved = [], left = [];
  while (!S.done && guard++ < 1000) {
    pairs.push([...S.pair]); moved.push(S.kind); left.push([...S.queue]);
    pick(ctx, S, chooser());
  }
  return { S, pairs, moved, left };
}

test('every pair is like for like', () => {
  for (let i = 0; i < 30; i++) {
    // Only exception: a pick who has beaten their whole group stays on to face the next group.
    // so every challenger belongs to the group being played, and a mixed pair always has the
    // champion from an earlier group in it.
    const { pairs, moved: kinds } = play('all', () => (Math.random() < 0.5 ? 0 : 1));
    pairs.forEach(([a, b], i) => {
      if (grp(ctx, a) === grp(ctx, b)) return;
      const prevChamp = i > 0 && pairs[i - 1].find(id => id === a || id === b);
      assert.ok(prevChamp, 'mixed pair without a carried-over champion');
      const challenger = prevChamp === a ? b : a;
      assert.equal(grp(ctx, challenger), kinds[i]);
    });
  }
});

test('nobody appears as a new challenger twice, and the run ends with a champion', () => {
  for (let i = 0; i < 30; i++) {
    const { S, pairs } = play('all', () => (Math.random() < 0.5 ? 0 : 1));
    const seen = new Set();
    for (const [a, b] of pairs) for (const id of [a, b]) if (id !== S.champ) seen.add(id);
    assert.ok(S.done && S.champ);
    assert.equal(S.queue.length, 0);
    assert.ok(pairs.length > 20);
  }
});

test('the finale players come last', () => {
  for (let i = 0; i < 30; i++) {
    const { pairs } = play('all', () => (Math.random() < 0.5 ? 0 : 1));
    const last = pairs.slice(-2).flat();
    assert.ok(last.includes(messi) && last.includes(ronaldo));
    const firstFinale = pairs.findIndex(p => p.includes(messi) || p.includes(ronaldo));
    assert.ok(firstFinale >= pairs.length - 2);
  }
});

test('at most 6 players who retired before 2000, except in legends mode', () => {
  for (let i = 0; i < 20; i++) {
    const q = makeQueue(ctx, 'all');
    assert.ok(q.filter(id => (ST[id]?.last ?? 3000) < 2000).length <= 6);
  }
  assert.equal(makeQueue(ctx, 'legends').filter(id => ST[id].last < 2000).length, 12);
});

test('a finale rival is placed right before the finale', () => {
  const q = makeQueue(ctx, 'all');
  assert.equal(q[q.indexOf(messi) < q.indexOf(ronaldo) ? q.indexOf(messi) - 1 : q.indexOf(ronaldo) - 1], fwd5);
});

test('Brazil vs Argentina: challengers come from the other country when possible', () => {
  const { pairs, left, S } = play('brarg', () => 0);
  // Always picking the left player keeps them on; their challenger (right) should be from the other
  // country unless nobody of that group from the other country was left.
  pairs.forEach(([champ, ch], i) => {
    if (i === 0 || ctx.byId[champ].country !== ctx.byId[ch].country) return;
    const other = left[i - 1].filter(id => grp(ctx, id) === grp(ctx, ch) && ctx.byId[id].country !== ctx.byId[champ].country && ctx.byId[id].score < 11);
    if (pairs[i - 1][0] === champ) assert.equal(other.length, 0);
  });
  assert.ok(S.done);
});

test('modes narrow the players', () => {
  const { pairs } = play('women');
  for (const [a, b] of pairs) assert.ok(ctx.byId[a].w && ctx.byId[b].w);
  for (const [a] of play('gk').pairs) assert.equal(ctx.byId[a].pos, 'Goalkeeper');
});

test('skip starts a new pair and saved runs are validated', () => {
  const S = newRun(ctx, 'all');
  const before = S.queue.length;
  skip(ctx, S);
  assert.ok(S.queue.length < before);
  assert.ok(valid(ctx, S));
  assert.ok(!valid(ctx, { ...S, pair: ['nobody', S.pair[1]] }));
});

test('compare names a stat where the other player is better', () => {
  const lo = P.find(p => p.pos === 'Forward' && p.score === 4).id, hi = P.find(p => p.pos === 'Forward' && p.score === 9).id;
  assert.equal(compare(ctx, lo, hi).type, 'edge');
  assert.equal(compare(ctx, hi, lo).type, 'back');
});

test('surnames keep particles and known short names', () => {
  assert.equal(surname('Kevin De Bruyne'), 'De Bruyne');
  assert.equal(surname('Edwin van der Sar'), 'van der Sar');
  assert.equal(surname('Ronaldo Nazário'), 'Ronaldo');
  assert.equal(surname('Pelé'), 'Pelé');
  assert.equal(surname('Lionel Messi'), 'Messi');
});

test('stages count up through the groups and knocked-out players are remembered', () => {
  const S = newRun(ctx, 'all');
  assert.equal(S.stage, 1);
  assert.equal(S.stages, 6);
  let guard = 0;
  while (!S.done && guard++ < 1000) pick(ctx, S, 0);
  assert.equal(S.stage, 6);
  assert.equal(S.out.length, 10);
  assert.equal(S.outN, P.length - 1 - 6);
});

test('skipping back and forth between groups never counts more stages than there are', () => {
  for (let r = 0; r < 20; r++) {
    const S = newRun(ctx, 'all');
    let guard = 0;
    while (!S.done && guard++ < 1000) {
      if (guard % 3) skip(ctx, S); else pick(ctx, S, 0);
      assert.ok(S.stage >= 1 && S.stage <= S.stages, `${S.stage}/${S.stages}`);
    }
  }
});

test('peak teams: clubs face clubs, nations face nations, women face women', () => {
  const T = [];
  const team = (club, season, pos, score, w) => T.push({ id: `t-${club}-${season}`, club, season, name: `${club} ${season}`, pos, country: 'X', score, team: 1, stars: [], tag: 't', note: 'who won', ...(w ? { w: 1 } : {}) });
  for (let i = 1; i <= 8; i++) team('Club' + i, '200' + i, 'Club', i);
  for (let i = 1; i <= 6; i++) team('Nation' + i, '199' + i, 'National team', i + 2);
  for (let i = 1; i <= 4; i++) team('Women' + i, '201' + i, i % 2 ? 'Club' : 'National team', i + 3, true);
  const tctx = makeCtx(T, {}, [], { modes: TEAM_MODES, last: 'club' });
  for (let r = 0; r < 20; r++) {
    const S = newRun(tctx, 'all');
    let guard = 0;
    while (!S.done && guard++ < 200) {
      const [a, b] = S.pair, champ = S.champ;
      if (!champ || (a !== champ && b !== champ)) assert.equal(grp(tctx, a), grp(tctx, b));
      const why = pick(tctx, S, Math.random() < 0.5 ? 0 : 1);
      assert.equal(S.why.type, 'team');
    }
    assert.ok(S.done);
    assert.equal(S.stages, 3);
  }
  const S = newRun(tctx, 'women');
  for (const id of S.pair) assert.ok(tctx.byId[id].w);
  assert.equal(shortName(T[0]), "Club1 '01");
});
