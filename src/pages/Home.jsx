import { Link } from 'react-router-dom';
import { useData, useTitle } from '../lib/data.js';
import Photo from '../components/Photo.jsx';

const LADDER = [
  ['Goalkeepers', 'Yashin, Buffon, Casillas, Neuer'],
  ['Defenders', 'Maldini, Beckenbauer, Cafu, Ramos'],
  ['Midfielders', 'Zidane, Xavi, Iniesta, Modrić'],
  ['Women', 'Marta, Hamm, Putellas, Bonmatí'],
  ['Forwards', 'Pelé, Maradona, Cruyff, Ronaldo'],
  ['The finale', 'Messi and Cristiano Ronaldo, every run'],
];
const STEPS = [
  ['Pick one', 'Click the player you rate higher, or use the ← and → keys. Your pick stays on.'],
  ['Like for like', 'Keepers face keepers, defenders face defenders, midfielders face midfielders, forwards face forwards.'],
  ['Crown a champion', "Nobody comes back once they're out. Beat everyone and share your champion's card."],
];

export default function Home() {
  useTitle("FootyMash: who's the better footballer?");
  const { data } = useData();
  const players = data?.players || [];
  const countries = [...new Set(players.map(p => p.country))].sort();
  const faces = ['lionel-messi', 'cristiano-ronaldo', 'pele', 'diego-maradona', 'zinedine-zidane', 'marta']
    .map(id => data?.ctx.byId[id]).filter(Boolean);
  const figures = [
    [players.length || '270+', 'players, past and present'],
    [countries.length || '50+', 'countries'],
    [data ? Object.keys(data.ctx.RIV).length : '20+', 'famous moments'],
    ['9', 'ways to play'],
  ];
  return (
    <main>
      <section className="hero-band">
        <div className="hero">
          <div>
            <span className="eyebrow">The football face-off</span>
            <h1>Who's the better footballer?</h1>
            <p className="lead">Two players, one click. Your pick stays on, the other is out, and the challengers get tougher until one champion is left.</p>
            <div className="hero-acts">
              <Link className="btn go big" to="/play">Start playing</Link>
              <Link className="btn light big" to="/players">See the players</Link>
            </div>
          </div>
          <div className="faces" aria-hidden="true">{faces.map(p => <div key={p.id} className="face"><Photo player={p} /></div>)}</div>
        </div>
      </section>

      <div className="figures">
        <div className="panel">{figures.map(([n, t]) => <div key={t}><b>{n}</b><span>{t}</span></div>)}</div>
      </div>

      <div className="page">
        <section>
          <span className="eyebrow">How it works</span>
          <h2>Three rules, one champion</h2>
          <div className="steps">
            {STEPS.map(([t, d], i) => <div key={t} className="panel"><span className="num">{i + 1}</span><h3>{t}</h3><p>{d}</p></div>)}
          </div>
        </section>

        <section className="section">
          <span className="eyebrow">The ladder</span>
          <h2>From rising names to the all-time greats</h2>
          <p className="sub">Every run climbs one position at a time, and ends the same way.</p>
          <ol className="ladder">{LADDER.map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}</ol>
        </section>

        {countries.length > 0 && (
          <section className="section">
            <span className="eyebrow">Who's in</span>
            <h2>{players.length} players from {countries.length} countries</h2>
            <p className="sub">Pick a country to see its players.</p>
            <div className="chips">{countries.map(c => <Link key={c} className="chip" to={'/players?country=' + encodeURIComponent(c)}>{c}</Link>)}</div>
          </section>
        )}

        <section className="cta-band">
          <div><h2>Ready to settle it?</h2><p>A full run takes a few minutes. Your progress is saved as you go.</p></div>
          <Link className="btn go big" to="/play">Start a run</Link>
        </section>
      </div>
    </main>
  );
}
