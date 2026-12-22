import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useData, useTitle } from '../lib/data.js';
import { useBoard, countryName, flag, plural } from '../lib/board.js';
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

// Everyone's picks added up: players ranked by how often they were picked, and picks per country.
export default function Leaderboard() {
  useTitle('Leaderboard · Footsters');
  const { data } = useData();
  const { board, ok, loaded } = useBoard();
  const [tab, setTab] = useState('all');
  const { hash } = useLocation();
  useEffect(() => { if (hash === '#countries' && loaded) document.getElementById('countries')?.scrollIntoView(); }, [hash, loaded]);
  if (!data) return <main className="page"><p className="sub">Loading…</p></main>;
  const ctx = { byId: data.byId }, items = Object.values(data.byId);
  const tabs = TABS.filter(([k, , t]) => k === 'all' || items.some(t)); // no Women tab while women are archived
  const test = (tabs.find(t => t[0] === tab) || tabs[0])[2];
  // Ranked by rating (the API sends them in that order).
  const rows = board.players.filter(r => r.w + r.l > 0 && ctx.byId[r.id] && test(ctx.byId[r.id]));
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
        <div><b>{board.total.toLocaleString('en')}</b><span>votes so far</span></div>
        <div><b>{board.today.toLocaleString('en')}</b><span>votes today</span></div>
        <div><b>{board.players.filter(r => r.w + r.l > 0).length}</b><span>players and teams with votes</span></div>
        <div><b>{board.countries.length}</b><span>countries voting</span></div>
      </div>

      <div className="lb-grid">
        <div>
          <div className="tabs" role="tablist">
            {tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}
          </div>
          <div className="panel table-wrap">
            {rows.length ? (
              <table className="lb-table">
                <thead><tr><th>#</th><th>{tab === 'teams' ? 'Team' : 'Player'}</th><th className="hide-s">{tab === 'teams' ? 'Type' : 'Position'}</th><th>Rating</th><th>Wins</th><th className="hide-s">Win rate</th><th className="hide-s" title="Runs won">Titles</th></tr></thead>
                <tbody>
                  {rows.map((r, i) => {
                    const p = ctx.byId[r.id], rate = r.w + r.l ? Math.round((r.w / (r.w + r.l)) * 100) : 0;
                    return (
                      <tr key={r.id}>
                        <td className="rk">{i + 1}</td>
                        <td><span className="pl"><span className="av"><Photo player={p} lazy small /></span><span><b>{p.name}</b><small>{p.country}</small></span></span></td>
                        <td className="hide-s">{p.team ? (p.w ? "Women's team" : p.pos) : p.pos}</td>
                        <td className="rating">{Math.round(r.r).toLocaleString('en')}</td>
                        <td><span className="votes"><b>{r.w.toLocaleString('en')}</b></span></td>
                        <td className="hide-s">{rate}%</td>
                        <td className="hide-s">{r.c ? '🏆 ' + r.c : '–'}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            ) : <p className="bp-empty">{ok ? 'No votes here yet. Play a run to get the board going.' : 'Votes appear here once the site is online.'}</p>}
          </div>
          <p className="lb-note">Ranked by rating: everyone starts at 1,500, and beating a highly rated player earns more than beating a low one. Titles are runs won.</p>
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
            ) : <p className="bp-empty">{ok ? 'No votes yet.' : 'Votes appear here once the site is online.'}</p>}
          </section>
          <LiveVotes board={board} ok={ok} byId={data.byId} n={12} />
        </aside>
      </div>
    </main>
  );
}
