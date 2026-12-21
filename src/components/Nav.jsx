import { Link, NavLink } from 'react-router-dom';
import Ball from './Ball.jsx';

export default function Nav() {
  return (
    <header className="nav">
      <Link className="brand" to="/"><Ball /><span>Footy<em>Mash</em></span></Link>
      <nav className="links" aria-label="Main">
        <NavLink to="/" end>Play</NavLink>
        <NavLink to="/teams">Teams</NavLink>
        <NavLink to="/leaderboard">Leaderboard</NavLink>
        <NavLink to="/players">Players</NavLink>
        <NavLink to="/about">About</NavLink>
      </nav>
    </header>
  );
}
