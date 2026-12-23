import { useState } from 'react';
import { Link } from 'react-router-dom';
import AllVotes from './AllVotes.jsx';
import Photo from './Photo.jsx';
import { ago, countryName, flag, plural, visitorId } from '../lib/board.js';
import { askName, useMyName } from '../lib/me.js';
import { shortName } from '../lib/engine.js';
import { rankBy } from '../lib/rank.js';

function Panel({ title, live, children, foot }) {
  return (
    <section className="bp panel">
      <h2 className="bp-h">{live && <i className="dot" />}{title}</h2>
      {children}
      {foot}
    </section>
  );
}
const Empty = ({ ok, children }) => <p className="bp-empty">{ok ? children : 'Votes appear here once the site is online.'}</p>;

// Players are ranked by titles (runs won) and teams by rating, like the leaderboard's opening views.
export function TopPlayers({ board, ok, ctx, n = 5, title = 'Top players', sort = 'titles' }) {
  const rows = rankBy(board.players.filter(r => r.w > 0 && ctx.byId[r.id]), sort).slice(0, n);
  return (
    <Panel title={title} foot={<Link className="bp-more" to="/leaderboard">View full leaderboard</Link>}>
      {rows.length ? (
        <ol className="bp-list">
          {rows.map((r, i) => {
            const p = ctx.byId[r.id];
            return (
              <li key={r.id}>
                <span className="rk">{i + 1}</span>
                <span className="av"><Photo player={p} small /></span>
                <span className="who"><b>{p.name}</b><small>{p.team ? p.country : p.pos}</small></span>
                {sort === 'titles'
                  ? <span className="num" title={plural(r.c || 0, 'title')}>🏆 {(r.c || 0).toLocaleString('en')}</span>
                  : <span className="num" title={plural(r.w, 'win')}>{Math.round(r.r).toLocaleString('en')} <small>pts</small></span>}
              </li>
            );
          })}
        </ol>
      ) : <Empty ok={ok}>No votes yet. Make the first pick.</Empty>}
    </Panel>
  );
}

// Your own picks say so, with your name if you gave one.
const voter = f => (f.u && f.u === visitorId ? (f.name ? `${f.name} (you)` : 'You') : f.name || 'Someone');

// byId: players and teams together, so the feed can name both.
export function LiveVotes({ board, ok, byId, n = 8 }) {
  const me = useMyName();
  const [all, setAll] = useState(false);
  const row = f => (
    <li key={f.t + f.w + f.l + f.u}>
      <span className="fl" aria-hidden="true">{flag(f.c)}</span>
      <span>
        <b>{voter(f)}</b> from {countryName(f.c)} picked{' '}
        <b className="hl">{shortName(byId[f.w])}</b> over {shortName(byId[f.l])}
        <small>{ago(f.t)}</small>
      </span>
    </li>
  );
  const rows = board.feed.filter(f => byId[f.w] && byId[f.l]).slice(0, n);
  return (
    <Panel title="Live votes" live foot={(<>
      {rows.length > 0 && <button type="button" className="bp-more" onClick={() => setAll(true)}>See latest votes</button>}
      {all && <AllVotes byId={byId} row={row} onClose={() => setAll(false)} />}
      <p className="bp-me">{me ? <>Playing as <b>{me}</b></> : 'Playing anonymously'} <button type="button" onClick={askName}>{me ? 'Change' : 'Add your name'}</button></p>
    </>)}>
      {rows.length ? (
        <ul className="bp-feed">
          {rows.map(row)}
        </ul>
      ) : <Empty ok={ok}>No votes yet.</Empty>}
    </Panel>
  );
}

export function TopCountries({ board, ok, n = 5 }) {
  const rows = board.countries.slice(0, n);
  return (
    <Panel title="Top countries" foot={board.countries.length > n && <Link className="bp-more" to="/leaderboard#countries">See all countries</Link>}>
      {rows.length ? (
        <ol className="bp-list">
          {rows.map((c, i) => (
            <li key={c.code}>
              <span className="rk">{i + 1}</span>
              <span className="fl" aria-hidden="true">{flag(c.code)}</span>
              <span className="who"><b>{countryName(c.code)}</b></span>
              <span className="num">{plural(c.n, 'vote')}</span>
            </li>
          ))}
        </ol>
      ) : <Empty ok={ok}>No votes yet.</Empty>}
    </Panel>
  );
}
