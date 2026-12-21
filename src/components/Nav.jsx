import { Link, NavLink } from 'react-router-dom';
import Ball from './Ball.jsx';

export default function Nav() {
  return (
    <header className="nav">
      <Link className="brand" to="/"><Ball /><span>Footy<em>Mash</em></span></Link>
      <nav className="links" aria-label="Main">
        <NavLink to="/" end>Home</NavLink>
        <NavLink to="/players">Players</NavLink>
        <NavLink to="/about">About</NavLink>
        <NavLink to="/play" className={({ isActive }) => 'cta' + (isActive ? ' active' : '')}>Play now</NavLink>
      </nav>
    </header>
  );
}
