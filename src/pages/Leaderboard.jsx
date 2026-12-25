import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useData, useTitle } from '../lib/data.js';
import { useBoard, RESTING, countryName, flag, plural } from '../lib/board.js';
import { SORTS, RATE_MIN, rankBy, winRate } from '../lib/rank.js';
import { LiveVotes } from '../components/BoardPanels.jsx';
import Photo from '../components/Photo.jsx';

const TABS = [
  ['all', 'All players', p => !p.team],
  ['gk', 'Goalkeepers', p => p.pos === 'Goalkeeper' && !p.w],
  ['def', 'Defenders', p => p.pos === 'Defender' && !p.w],
  ['mid', 'Midfielders', p => p.pos === 'Midfielder' && !p.w],
  ['fwd', 'Forwards', p => p.pos === 'Forward' && !p.w],
  ['w', 'Women', p => !!p.w && !p.team],
  ['teams', 'Peak teams', p => !!p.team],
];

const NOTES = {
  titles: 'Ranked by titles: how many runs a player has won. Ties go to the higher rating.',
  rating: 'Ranked by rating: everyone starts at 1,500, and beating a highly rated player earns more than beating a low one.',
  wins: 'Ranked by wins: how many times a player was picked over another. The winner stays on, so one run can add dozens.',
  rate: `Ranked by win rate: the share of match-ups won. Anyone with fewer than ${RATE_MIN} match-ups is listed last.`,
};

// Everyone's picks added up: players ranked by titles, rating, wins or win rate, and picks per country.
export default function Leaderboard() {
  useTitle('Leaderboard · Footsters');
  const { data } = useData();
  const { board, ok, loaded } = useBoard();
  const [tab, setTab] = useState('all');
  const [picked, setPicked] = useState(null); // the sort chosen, if any
  const { hash } = useLocation();
  useEffect(() => { if (hash === '#countries' && loaded) document.getElementById('countries')?.scrollIntoView(); }, [hash, loaded]);
  if (!data) return <main className="page"><p className="sub">Loading…</p></main>;
  const ctx = { byId: data.byId }, items = Object.values(data.byId);
  const tabs = TABS.filter(([k, , t]) => k === 'all' || items.some(t)); // no Women tab while women are archived
  const fig = n => (ok || board.total ? n : '–'); // no scores yet isn't zero votes
  const test = (tabs.find(t => t[0] === tab) || tabs[0])[2];
  // Until a sort is picked: titles for everyone together (the biggest names only join a run at the end, so
  // they get few wins), rating within a position.
  const sort = picked || (tab === 'all' ? 'titles' : 'rating');
  const rows = rankBy(board.players.filter(r => r.w + r.l > 0 && ctx.byId[r.id] && test(ctx.byId[r.id])), sort);
  // Column classes: the sorted one is marked, and always shown on phones, where there's room for two.
  const col = k => (k === sort ? 'by' : k === 'rating' || (k === 'wins' && sort === 'rating') ? '' : 'hide-s');
  const th = (k, label, title) => <th className={'n ' + col(k)} aria-sort={k === sort ? 'descending' : undefined} title={title}>{label}</th>;
  return (
    <main className="page lb">
      <div className="page-head">
        <div>
          <span className="eyebrow">Community</span>
          <h1>Leaderboard</h1>
          <p className="sub">Every pick by every player, added up. A vote is one time a player or team was picked over another.</p>
        </div>
        <Link className="btn go" to="/">Play now</Link>
      </div>

      <div className="figs panel">
        <div><b>{fig(board.total.toLocaleString('en'))}</b><span>votes so far</span></div>
        <div><b>{fig(board.today.toLocaleString('en'))}</b><span>votes today</span></div>
        <div><b>{fig(board.players.filter(r => r.w + r.l > 0).length)}</b><span>players and teams with votes</span></div>
        <div><b>{fig(board.countryCount ?? board.countries.length)}</b><span>countries voting</span></div>
      </div>

      <div className="lb-grid">
        <div>
          <div className="tabs" role="tablist">
            {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
          </div>
          <div className="sorts" role="group" aria-labelledby="sort-by">
            <span id="sort-by">Rank by</span>
            {SORTS.map(([k, label]) => <button key={k} aria-pressed={sort === k} className={sort === k ? 'on' : ''} onClick={() => setPicked(k)}>{label}</button>)}
          </div>
          <div className="panel table-wrap">
            {rows.length ? (
              <table className="lb-table">
                <thead><tr><th className="rk-h">#</th><th>{tab === 'teams' ? 'Team' : 'Player'}</th><th className="pos hide-s">{tab === 'teams' ? 'Type' : 'Position'}</th>{th('rating', 'Rating')}{th('wins', 'Wins')}{th('rate', 'Win rate')}{th('titles', 'Titles', 'Runs won')}</tr></thead>
                <tbody>
                  {rows.map((r, i) => {
                    const p = ctx.byId[r.id];
                    return (
                      <tr key={r.id}>
                        <td className="rk">{i + 1}</td>
                        <td><span className="pl"><span className="av"><Photo player={p} lazy small /></span><span><b>{p.name}</b><small>{p.country}</small></span></span></td>
                        <td className="pos hide-s">{p.team ? (p.w ? "Women's team" : p.pos) : p.pos}</td>
                        <td className={'n rating ' + col('rating')}>{Math.round(r.r).toLocaleString('en')}</td>
                        <td className={'n ' + col('wins')}><span className="votes"><b>{r.w.toLocaleString('en')}</b></span></td>
                        <td className={'n ' + col('rate')}>{Math.round(winRate(r) * 100)}%</td>
                        <td className={'n titles ' + col('titles')}>{r.c ? <><span className="cup" aria-hidden="true">🏆</span>{r.c.toLocaleString('en')}</> : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <p className="bp-empty">{ok ? 'No votes here yet. Play a run to get the board going.' : loaded ? RESTING : 'Loading…'}</p>}
          </div>
          <p className="lb-note">{NOTES[sort]}</p>
        </div>
        <aside>
          <section className="panel bp" id="countries">
            <h2 className="bp-h">Countries</h2>
            {board.countries.length ? (
              <ol className="bp-list">
                {board.countries.map((c, i) => (
                  <li key={c.code}><span className="rk">{i + 1}</span><span className="fl" aria-hidden="true">{flag(c.code)}</span><span className="who"><b>{countryName(c.code)}</b></span><span className="num">{plural(c.n, 'vote')}</span></li>
                ))}
              </ol>
            ) : <p className="bp-empty">{ok ? 'No votes yet.' : loaded ? RESTING : 'Loading…'}</p>}
          </section>
          <LiveVotes board={board} ok={ok} byId={data.byId} n={12} />
        </aside>
      </div>
    </main>
  );
}
