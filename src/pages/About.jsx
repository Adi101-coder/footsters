import { Link } from 'react-router-dom';
import { useData, useTitle } from '../lib/data.js';

export default function About() {
  useTitle('About · Footsters');
  const { data } = useData();
  const players = data?.players || [], women = players.some(p => p.w);
  return (
    <main className="page about">
      <span className="eyebrow">About</span>
      <h1>About Footsters</h1>
      <div className="panel">
      <p>Footsters is a quick way to settle the oldest argument in football: who's better? Two players appear side by side and you click the one you rate higher. Your pick stays on, the other is out for the rest of the run, and the next challenger walks out.</p>
      <h2 style={{ marginTop: 0 }}>How a run works</h2>
      <ul>
        <li><b>Like for like.</b> Goalkeepers face goalkeepers, defenders face defenders, midfielders face midfielders and forwards face forwards.{women && ' Women face women.'}</li>
        <li><b>Challengers climb.</b> Each run starts with newer and lesser-known names and builds to the all-time greats. Messi and Cristiano Ronaldo are always the last two.</li>
        <li><b>Mostly recent players.</b> At most six players whose careers ended before 2000 turn up in a run, except in Legends mode.</li>
        <li><b>A number after every pick.</b> A short note names a career number where the player you didn't pick had the edge: league goals and appearances, or international caps and goals.</li>
        <li><b>What everyone else thinks.</b> After each pick a bar shows how many other people made the same call.</li>
      </ul>
      <h2>The ladder</h2>
      <p>Every run climbs one position at a time, from rising names to the all-time greats, and ends the same way.</p>
      <ol className="ladder">
        {[['Goalkeepers', 'Yashin, Buffon, Casillas, Neuer'], ['Defenders', 'Maldini, Beckenbauer, Cafu, Ramos'],
          ['Midfielders', 'Zidane, Xavi, Iniesta, Modrić'], ...(women ? [['Women', 'Marta, Hamm, Putellas, Bonmatí']] : []),
          ['Forwards', 'Pelé, Maradona, Cruyff, Ronaldo'], ['The finale', 'Messi and Cristiano Ronaldo, every run']]
          .map(([t, d]) => <li key={t}><b>{t}</b><span>{d}</span></li>)}
      </ol>
      <h2>The leaderboard</h2>
      <p>Every pick anyone makes counts as a vote for that player. The <Link to="/leaderboard">leaderboard</Link> adds them up, with a live feed of the latest picks and the countries voting most. The feed shows your country, worked out from your connection, and the name you play under if you gave one. You can change it, or stay anonymous, from the Live votes panel; picks you've already made keep the name they were made with.</p>
      <p><Link className="btn go" to="/">Play now</Link></p>
      <h2>Small print</h2>
      <p>Career standings are a fan's judgement, not official rankings. Numbers come from each player's Wikipedia infobox and cover league games only, so they may lag behind the latest matches. Footsters is a fan-made project and isn't affiliated with FIFA, any league, club or player.</p>
      <p>Every photo is used under a free licence, with its photographer credited on the <Link to="/credits">photo credits</Link> page.</p>
      </div>
    </main>
  );
}
