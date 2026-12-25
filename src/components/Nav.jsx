import { Link, NavLink } from 'react-router-dom';
import Ball from './Ball.jsx';

export default function Nav() {
  return (
    <header className="nav">
      <Link className="brand" to="/"><Ball /><span>Foot<em>sters</em></span></Link>
      <nav className="links" aria-label="Main">
        <NavLink to="/" end>Play</NavLink>
        <NavLink to="/teams">Teams</NavLink>
        <NavLink to="/leaderboard">Leaderboard</NavLink>
        <NavLink to="/players">Players</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>
      <a className="nav-coffee" href="https://buymeacoffee.com/adit_katiyar" target="_blank" rel="noopener noreferrer" aria-label="Buy me a coffee"><span aria-hidden="true">☕</span><span className="long">Buy me a coffee</span><span className="short">Coffee</span></a>
    </header>
  );
}
