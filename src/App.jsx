import { Routes, Route, Link, Navigate, useLocation } from 'react-router-dom';
import Nav from './components/Nav.jsx';
import Footer from './components/Footer.jsx';
import NameDialog from './components/NameDialog.jsx';
import { Analytics } from '@vercel/analytics/react'; // Vercel Web Analytics: page views, no cookies
import Play from './pages/Play.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import Players from './pages/Players.jsx';
import About from './pages/About.jsx';
import Credits from './pages/Credits.jsx';
import Coffee from './pages/Coffee.jsx';

// Old /play links (with ?mode=) land on the game, which is the home page.
function ToGame() {
  const { search } = useLocation();
  return <Navigate to={'/' + search} replace />;
}

export default function App() {
  return (
    <>
      <Nav />
      <Routes>
        <Route path="/" element={<Play key="players" />} />
        <Route path="/teams" element={<Play key="teams" teams />} />
        <Route path="/play" element={<ToGame />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/players" element={<Players />} />
        <Route path="/about" element={<About />} />
        <Route path="/credits" element={<Credits />} />
        <Route path="/coffee" element={<Coffee />} />
        <Route path="*" element={<main className="page"><h1>Offside</h1><p className="sub">There's no page here. <Link to="/">Back to the game</Link>.</p></main>} />
      </Routes>
      <Footer />
      <NameDialog />
      <Analytics />
    </>
  );
}
