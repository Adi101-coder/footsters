import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData, useTitle, cardPhotos, loadCredits, preload, ready } from '../lib/data.js';
import { modeOf, GNAME, grp, newRun, pick, skip, valid, upcoming, order, choose as nextFor, surname, shortName, fmtStat } from '../lib/engine.js';
import { makeCard } from '../lib/shareCard.js';
import Photo from '../components/Photo.jsx';
import { TopPlayers, LiveVotes, TopCountries } from '../components/BoardPanels.jsx';
import { useBoard, visitorId } from '../lib/board.js';
import { myName } from '../lib/me.js';
import { countryFlag } from '../lib/flags.js';

const AHEAD = 10;     // players to fetch ahead of the current pair
const MIN_ONLINE = 5; // fewer people online than this isn't shown: "1 online" makes the site look empty
const WAIT_MS = 700;  // longest a pick waits for the next photos

// Saved runs, one per game. Bump a key when its order or line-up changes, so saved runs restart.
// Keys keep the site's old name (FootyMash) so saved runs survive the rename to Footsters.
const KEYS = { players: 'footymash.v1', teams: 'footymash.teams.v1' };
const load = key => { try { return JSON.parse(localStorage.getItem(key)); } catch { return null; } };
const save = (key, S) => { try { localStorage.setItem(key, JSON.stringify(S)); } catch { /* private mode */ } };

// The game. teams: pick between peak teams (/teams) instead of players (/).
export default function Play({ teams = false }) {
  const KEY = teams ? KEYS.teams : KEYS.players;
  useTitle(teams ? 'Peak teams · Footsters' : "Footsters: who's the better footballer?");
  const { data, error } = useData();
  const ctx = teams ? data?.teamCtx : data?.ctx;
  const [S, setS] = useState(null);
  const [flash, setFlash] = useState(null);  // which card just won, for the pulse
  const [crowd, setCrowd] = useState(null);  // what everyone else picked for the last pair
  const [params, setParams] = useSearchParams();
  const { board, ok: boardOk, refresh } = useBoard();
  const voteSeq = useRef(0);
  const waiting = useRef(false);  // a pick is waiting for the next photos
  const gen = useRef(0);           // bumped by skip and restart, so a waiting pick doesn't undo them

  // Start: resume the saved run, unless the link asks for another mode.
  useEffect(() => {
    if (!ctx || S) return;
    const saved = load(KEY), want = params.get('mode');
    if (want && modeOf(want, ctx).key === want && want !== saved?.mode) setS(newRun(ctx, want));
    else if (valid(ctx, saved)) setS({ ...saved, mode: modeOf(saved.mode, ctx).key });
    else setS(newRun(ctx, saved?.mode || 'all'));
  }, [ctx, S, params, KEY]);

  useEffect(() => { if (S) save(KEY, S); }, [S, KEY]);

  // Keep the mode in the address bar, so a link starts the same kind of run.
  useEffect(() => {
    if (!S) return;
    const cur = params.get('mode') || 'all';
    if (cur !== S.mode) setParams(S.mode === 'all' ? {} : { mode: S.mode }, { replace: true });
  }, [S, params, setParams]);

  // Fetch the photos that can come up next, so they're ready before the click: first whoever can face
  // the two on screen, then the next players in the queue.
  useEffect(() => {
    if (!ctx || !S) return;
    const ids = [...new Set([...upcoming(ctx, S), ...order(ctx, S).slice(0, AHEAD)])];
    for (const url of ids.flatMap(u => (ctx.byId[u] ? cardPhotos(ctx.byId[u]) : []))) preload(url);
  }, [ctx, S]);

  const vote = useCallback((win, lose) => {
    const n = ++voteSeq.current;
    setCrowd(null);
    fetch('/api/vote', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ w: win, l: lose, u: visitorId, n: myName() }) })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!d) return;
        refresh();
        if (n === voteSeq.current && typeof d.w === 'number') setCrowd({ win, lose, w: d.w, l: d.l });
      })
      .catch(() => {});
  }, [refresh]);

  // The vote goes off at once; the next pair shows when its photos are ready (or after WAIT_MS at most),
  // so a card never appears as an empty grey box. Clicks while waiting are ignored.
  const choose = useCallback(async side => {
    if (!S || S.done || !S.pair || waiting.current) return;
    const next = structuredClone(S);
    const { win, lose } = pick(ctx, next, side);
    vote(win, lose);
    if (next.done && next.champ) {  // the run is over: one more title for its champion
      fetch('/api/champion', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ id: next.champ }) }).catch(() => {});
    }
    if (!next.done && next.pair) {
      const g = gen.current;
      waiting.current = true;
      await ready(next.pair.flatMap(id => cardPhotos(ctx.byId[id])), WAIT_MS);
      waiting.current = false;
      if (g !== gen.current) return;
    }
    setS(next);
    setFlash({ side, n: Date.now() });
  }, [S, ctx, vote]);

  const doSkip = useCallback(() => {
    if (!S || S.done || waiting.current) return;
    const next = structuredClone(S);
    skip(ctx, next);
    gen.current++;
    voteSeq.current++; setCrowd(null); setFlash(null);
    setS(next);
  }, [S, ctx]);

  const restart = useCallback(mode => {
    gen.current++; waiting.current = false;
    voteSeq.current++; setCrowd(null); setFlash(null);
    setS(newRun(ctx, mode));
  }, [ctx]);

  useEffect(() => {
    const onKey = e => {
      if (e.target.closest?.('select, input, textarea') || document.querySelector('dialog[open]')) return;
      if (e.key === 'ArrowLeft') choose(0);
      else if (e.key === 'ArrowRight') choose(1);
      else if (e.key.toLowerCase() === 's') doSkip();
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [choose, doSkip]);

  const title = teams ? <>Which team was <span>better?</span></> : <>Who's the better <span>footballer?</span></>;
  if (error) return <main className="game"><Band title={title} teams={teams} /><p className="msg">Couldn't load the game. Reload the page to try again.</p></main>;
  if (!ctx || !S) return <main className="game"><Band title={title} teams={teams} /><p className="msg">Loading…</p></main>;

  const rival = !S.done && S.riv && ctx.RIV[S.riv];
  const kind = S.done ? null : S.kind || grp(ctx, S.pair[0]);
  return (
    <main className="game">
    <Band title={title} teams={teams}>
      {boardOk && (
        <p className="live-pill"><i className="dot" />{board.online >= MIN_ONLINE && <><b>{board.online.toLocaleString('en')}</b> online<span className="sep">/</span></>}<b>{board.total.toLocaleString('en')}</b> {board.total === 1 ? 'vote' : 'votes'} so far</p>
      )}
      <div className="score">
        <span className="score-k">{S.done ? 'Full time' : <>Stage {Math.min(S.stage || 1, S.stages || Infinity)}{S.stages ? <small>/{S.stages}</small> : ''}</>}</span>
        <span className="score-v">{S.done ? 'Champion crowned' : GNAME[kind]}</span>
      </div>
      <label className="mode">Mode{' '}
        <select value={S.mode} onChange={e => restart(e.target.value)}>
          {ctx.modes.map(m => <option key={m.key} value={m.key}>{m.label}</option>)}
        </select>
      </label>
    </Band>
    <div className="play-wrap">
    <aside className="side left">
      <TopPlayers board={board} ok={boardOk} ctx={ctx} title={teams ? 'Top teams' : 'Top players'} sort={teams ? 'rating' : 'titles'} />
      <LiveVotes board={board} ok={boardOk} byId={data.byId} n={6} />
    </aside>
    <div className="play">
      <Why ctx={ctx} S={S} crowd={crowd} />
      {rival && <p className="rival" aria-live="polite"><span className="k">btw you know what</span> — <b>{rival.title}.</b> {rival.note}</p>}

      {S.done ? <Champion ctx={ctx} S={S} onAgain={() => restart(S.mode)} /> : (
        <>
          <div className="arena">
            {[0, 1].map(side => {
              const id = S.pair[side], p = ctx.byId[id], mine = S.champ === id && S.streak > 0;
              return (
                <button key={side} className={'pick' + (mine ? ' mine' : '')} onClick={() => choose(side)} aria-label={'Pick ' + p.name}>
                  {mine && <span className="badge">✓ Your pick{S.streak > 1 ? ` · ${S.streak} in a row` : ''}</span>}
                  <div className={p.photo ? 'ph wide' : 'ph'} key={id}><Photo player={p} /></div>
                  <span className="cap" key={'c' + id}>
                    <span className="nm">{p.name}</span>
                    <span className="meta"><span className="flag" aria-hidden="true">{countryFlag(p.country)}</span>{p.team ? p.tag : <>{p.country}<span className="sep">/</span>{p.pos}</>}</span>
                    <span className="pickbtn">Pick {shortName(p)}</span>
                  </span>
                  {flash?.side === side && <span className="glow" key={flash.n} />}
                </button>
              );
            })}
            <div className="vs" aria-hidden="true"><span>VS</span></div>
          </div>
          <p className="keys">Tip: use ← and → to pick, S to skip a pair{teams ? '. Each team is shown by some of its stars.' : ''}</p>
        </>
      )}
    </div>
    <aside className="side right">
      <YourRun ctx={ctx} S={S} />
      <TopCountries board={board} ok={boardOk} />
    </aside>
    </div>
    </main>
  );
}

// The black title band across the top of the game, with geometric shapes in tournament colours.
function Band({ title, teams, children }) {
  return (
    <header className="band">
      <div className="shapes" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
      <div className="band-in">
        <div>
          <nav className="switch" aria-label="Game">
            <Link to="/" className={teams ? '' : 'on'} aria-current={teams ? undefined : 'page'}>Players</Link>
            <Link to="/teams" className={teams ? 'on' : ''} aria-current={teams ? 'page' : undefined}>Peak teams</Link>
          </nav>
          <h1>{title}</h1>
        </div>
        <div className="band-side">{children}</div>
      </div>
      <div className="stripe" aria-hidden="true" />
    </header>
  );
}

// Our take on "upcoming and past": who's next for your pick, and who you've knocked out.
function YourRun({ ctx, S }) {
  const left = S.done ? 0 : S.queue.length;
  const next = S.done || !S.champ ? null : nextFor(ctx, S, S.champ);
  const out = (S.out || []).filter(id => ctx.byId[id]).slice(0, 4);
  return (
    <section className="bp panel">
      <h2 className="bp-h"><i className="dot blue" />Your run</h2>
      <div className="run-figs">
        <div><b>{left}</b><span>{ctx.P[0]?.team ? 'team' : 'player'}{left === 1 ? '' : 's'} left</span></div>
        <div><b>{S.outN || 0}</b><span>knocked out</span></div>
        <div><b>{S.done ? '🏆' : S.streak}</b><span>streak</span></div>
      </div>
      {next && (
        <div className="run-block">
          <p className="run-k">Up next for {shortName(ctx.byId[S.champ])}</p>
          <div className="run-row"><span className="av"><Photo player={ctx.byId[next]} small /></span><span className="who"><b>{ctx.byId[next].name}</b><small>{ctx.byId[next].team ? ctx.byId[next].tag : ctx.byId[next].country}</small></span></div>
        </div>
      )}
      <div className="run-block">
        <p className="run-k">Knocked out</p>
        {out.length ? out.map(id => (
          <div className="run-row out" key={id}><span className="av"><Photo player={ctx.byId[id]} small /></span><span className="who"><b>{ctx.byId[id].name}</b><small>{ctx.byId[id].team ? ctx.byId[id].country : ctx.byId[id].pos}</small></span></div>
        )) : <p className="bp-empty tight">Nobody yet. Make your first pick.</p>}
      </div>
    </section>
  );
}

// The line under the title: a stat where the player you didn't pick had the edge, and what others picked.
function Why({ ctx, S, crowd }) {
  const y = S.why;
  if (!y) {
    return ctx.P[0]?.team
      ? <p className="why hint">Pick a team to start. After each pick you'll learn what the side you knocked out achieved.</p>
      : <p className="why hint">Pick a player to start. After each pick you'll see a number where the other one had the edge.</p>;
  }
  const w = ctx.byId[y.win].name, l = ctx.byId[y.lose].name;
  if (y.type === 'team') {
    return (
      <p className="why" aria-live="polite">
        <span>You picked {w} over <b className="tm">{l}</b>, {ctx.byId[y.lose].note}.</span>
        {crowd && crowd.win === y.win && crowd.lose === y.lose && <Crowd ctx={ctx} c={crowd} />}
      </p>
    );
  }
  const fmt = v => fmtStat(y.k, v);
  const what = y.k === 'gpg' ? 'a better league scoring rate' : 'more ' + y.label;
  const unit = y.k === 'gpg' ? ' goals a game' : '';
  let text;
  if (y.type === 'edge') text = <>You picked {w} over {l}, though {surname(l)} has {what}: <b>{fmt(y.l)}</b>{unit} to {fmt(y.w)}.</>;
  else if (y.type === 'back') text = <>You picked {w} over {l}, and the numbers back you: {surname(w)} has {what}, <b>{fmt(y.w)}</b>{unit} to {fmt(y.l)}.</>;
  else text = <>You picked {w} over {l}. Their careers are hard to compare on the numbers.</>;
  const m = S.moved;
  return (
    <p className="why" aria-live="polite">
      <span>{text}{m && <> <b>{ctx.byId[m.id].name}</b> has beaten all the {GNAME[m.from]}. Now they take on the {GNAME[m.to]}.</>}</span>
      {crowd && crowd.win === y.win && crowd.lose === y.lose && <Crowd ctx={ctx} c={crowd} />}
    </p>
  );
}

function Crowd({ ctx, c }) {
  const t = c.w + c.l, pct = Math.round((c.w / t) * 100), w = shortName(ctx.byId[c.win]), l = shortName(ctx.byId[c.lose]);
  return (
    <small className="crowd">
      {t >= 5 && <span className="bar"><i style={{ width: pct + '%' }} /></span>}
      <span>{t < 5 ? <>You're one of the first to judge {w} vs {l}.</> : pct >= 50 ? <><b>{pct}%</b> of people picked {w} over {l}.</> : <>Only <b>{pct}%</b> of people picked {w} over {l}. Bold call.</>}</span>
    </small>
  );
}

function Champion({ ctx, S, onAgain }) {
  const p = ctx.byId[S.champ] || ctx.P[0];
  const names = S.beaten.map(id => ctx.byId[id]?.name).filter(Boolean);
  const modeLabel = S.mode !== 'all' ? modeOf(S.mode, ctx).label : '';
  const [card, setCard] = useState(null);  // {url, file}

  useEffect(() => {
    let live = true, url = null;
    // A team's card uses several stars' photos, so credit all of their photographers.
    const creditFor = cr => (p.stars && !p.photo
      ? { author: [...new Set(p.stars.slice(0, 4).map(id => cr[id]?.author).filter(Boolean))].join('; '), license: 'various free licences' }
      : cr[p.id]);
    loadCredits().then(cr => makeCard({ player: p, beaten: names, modeLabel, credit: creditFor(cr) })).then(blob => {
      if (!live || !blob) return;
      url = URL.createObjectURL(blob);
      setCard({ url, file: new File([blob], 'footsters-champion.png', { type: 'image/png' }) });
    }).catch(() => {});
    return () => { live = false; if (url) URL.revokeObjectURL(url); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [p.id, S.mode]);

  const shareURL = location.origin + (p.team ? '/teams' : '/') + (S.mode !== 'all' ? '?mode=' + S.mode : '');
  const text = `My Footsters champion${modeLabel ? ' (' + modeLabel + ')' : ''}: ${p.name}. Who's yours?`;
  const share = async () => {
    const withFile = card && { files: [card.file], text: text + ' ' + shareURL };
    try {
      if (withFile && navigator.canShare?.(withFile)) return await navigator.share(withFile);
      if (navigator.share) return await navigator.share({ text, url: shareURL });
    } catch { return; }
    if (card) { const a = document.createElement('a'); a.href = card.url; a.download = 'footsters-champion.png'; a.click(); }
  };

  return (
    <section className="crown panel">
      <div className="card">{card ? <img src={card.url} alt={`Share card: ${p.name}, champion of this run`} /> : <Photo player={p} />}</div>
      <div>
        <p className="k">Champion of this run{modeLabel && ' · ' + modeLabel}</p>
        <h2>{p.team ? <>{p.club} <span className="nobr">{p.season}</span></> : p.name}</h2>
        <p className="beat">{p.country} · {p.pos}.{' '}
          {names.length > 0 && <>Beat <b>{names.slice(-5).join(', ')}</b>{names.length > 5 && ` and ${names.length - 5} more`} on the way.</>}
        </p>
        <div className="acts">
          <button className="btn go" onClick={share}>Share my champion</button>
          {card && <a className="btn" href={card.url} download="footsters-champion.png">Save image</a>}
          <button className="btn" onClick={onAgain}>Start a new run</button>
        </div>
      </div>
    </section>
  );
}
