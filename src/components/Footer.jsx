import { Link } from 'react-router-dom';
import Ball from './Ball.jsx';

export default function Footer() {
  return (
    <footer className="foot">
      <div className="foot-in">
        <Link className="brand" to="/"><Ball size={26} /><span>Foot<em>sters</em></span></Link>
        <nav aria-label="Footer">
          <Link to="/">Play</Link>
          <Link to="/leaderboard">Leaderboard</Link>
          <Link to="/players">Players</Link>
          <Link to="/about">About</Link>
          <Link to="/credits">Photo credits</Link>
          <a className="foot-coffee" href="https://buymeacoffee.com/adit_katiyar" target="_blank" rel="noopener noreferrer">Buy me a coffee</a>
        </nav>
        <small>A fan-made game, not affiliated with FIFA, any league, club or player. Photos from Wikimedia Commons under free licences, credited on the <Link to="/credits">credits page</Link>.</small>
      </div>
    </footer>
  );
}
