import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData, useTitle, loadCredits } from '../lib/data.js';
import Photo from '../components/Photo.jsx';

// The licence's own page, so every credit links to its terms (CC BY and CC BY-SA require this).
function licenceURL(l) {
  const m = /^CC (BY(?:-SA)?) ([0-9.]+)/i.exec(l || '');
  if (m) return `https://creativecommons.org/licenses/${m[1].toLowerCase()}/${m[2]}/`;
  if (/^CC0/i.test(l)) return 'https://creativecommons.org/publicdomain/zero/1.0/';
  return null;
}

function Row({ item, c }) {
  const url = licenceURL(c.license);
  return (
    <li className="cr-row">
      <span className="av"><Photo player={item} lazy small /></span>
      <span className="cr-who">
        <b>{item.name}</b>
        <small>
          Photo: {c.author}{c.note ? ` (${c.note})` : ''} · {url ? <a href={url} target="_blank" rel="noreferrer">{c.license}</a> : c.license} ·{' '}
          <a href={c.source} target="_blank" rel="noreferrer">Original on Wikimedia Commons</a>
        </small>
      </span>
    </li>
  );
}

// Who took every photo on the site, under which licence, and where the original is.
export default function Credits() {
  useTitle('Photo credits · Footsters');
  const { data } = useData();
  const [credits, setCredits] = useState(null);
  const [q, setQ] = useState('');
  useEffect(() => { loadCredits().then(setCredits); }, []);
  const [teams, players] = useMemo(() => {
    if (!data || !credits) return [[], []];
    const match = p => !q || p.name.toLowerCase().includes(q.toLowerCase());
    const by = (a, b) => a.name.localeCompare(b.name);
    return [data.teams.filter(t => t.photo && credits[t.id] && match(t)).sort(by), data.players.filter(p => credits[p.id] && match(p)).sort(by)];
  }, [data, credits, q]);

  return (
    <main className="page credits-page">
      <span className="eyebrow">Credits</span>
      <h1>Photo credits</h1>
      <p className="sub">
        Every photo on Footsters is by the photographer named here and is used under a free licence from Wikimedia Commons
        (Creative Commons or public domain). Photos have been cropped and resized; the originals are linked. Thank you to everyone
        who shares their pictures freely. Teams without a free photo are shown by their stars' portraits.
      </p>
      <p className="sub">If you took one of these photos and want it credited differently or removed, see the original's page on Wikimedia Commons, or open an issue on the project.</p>
      <input className="cr-search" type="search" placeholder="Search a player or team" value={q} onChange={e => setQ(e.target.value)} aria-label="Search credits" />
      {!credits || !data ? <p className="sub">Loading…</p> : (
        <>
          <h2>Team photos <small>({teams.length})</small></h2>
          {teams.length ? <ul className="cr-list panel">{teams.map(t => <Row key={t.id} item={t} c={credits[t.id]} />)}</ul> : <p className="sub">No match.</p>}
          <h2>Player photos <small>({players.length})</small></h2>
          {players.length ? <ul className="cr-list panel">{players.map(p => <Row key={p.id} item={p} c={credits[p.id]} />)}</ul> : <p className="sub">No match.</p>}
          <h2>Everything else</h2>
          <p className="sub">Career numbers come from Wikipedia. Fonts: Archivo and Inter (SIL Open Font License). Footsters is a fan-made project, not affiliated with FIFA, any league, club or player. <Link to="/about">About Footsters</Link>.</p>
        </>
      )}
    </main>
  );
}
