import { Routes, Route, Link } from 'react-router-dom';
import Nav from './components/Nav.jsx';
import Footer from './components/Footer.jsx';
import Home from './pages/Home.jsx';
import Play from './pages/Play.jsx';
import Players from './pages/Players.jsx';
import About from './pages/About.jsx';

export default function App() {
  return (
    <>
      <Nav />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/play" element={<Play />} />
        <Route path="/players" element={<Players />} />
        <Route path="/about" element={<About />} />
        <Route path="*" element={<main className="page"><h1>Offside</h1><p className="sub">There's no page here. <Link to="/">Back to the home page</Link>.</p></main>} />
      </Routes>
      <Footer />
    </>
  );
}
