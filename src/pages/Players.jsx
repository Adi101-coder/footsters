import { useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useData, useTitle } from '../lib/data.js';
import Photo from '../components/Photo.jsx';

const POS = ['Goalkeeper', 'Defender', 'Midfielder', 'Forward'];

// Gallery of every player: search, filter by country and position, sort. Filters live in the URL.
export default function Players() {
  useTitle('Players · Footsters');
  const { data } = useData();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') || '', country = params.get('country') || '', pos = params.get('pos') || '', sort = params.get('sort') || 'name';
  const set = (k, v) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };
  const players = data?.players || [];
  const countries = useMemo(() => [...new Set(players.map(p => p.country))].sort(), [players]);
  const list = players
    .filter(p => (!q || p.name.toLowerCase().includes(q.toLowerCase())) && (!country || p.country === country) &&
      (!pos || (pos === 'Women' ? p.w : p.pos === pos && !p.w)))
    .sort(sort === 'country' ? (a, b) => a.country.localeCompare(b.country) || a.name.localeCompare(b.name) : (a, b) => a.name.localeCompare(b.name));
  return (
    <main className="page">
      <div className="page-head">
        <div>
          <span className="eyebrow">The squad</span>
          <h1>Players</h1>
          <p className="sub">Everyone who can turn up in a run. Photos are free-licence pictures from Wikimedia Commons.</p>
        </div>
      </div>
      <div className="filters panel">
        <input type="search" placeholder="Search by name" value={q} onChange={e => set('q', e.target.value)} aria-label="Search by name" />
        <select value={country} onChange={e => set('country', e.target.value)} aria-label="Country">
          <option value="">All countries</option>{countries.map(c => <option key={c}>{c}</option>)}
        </select>
        <select value={pos} onChange={e => set('pos', e.target.value)} aria-label="Position">
          <option value="">All positions</option>{POS.map(p => <option key={p}>{p}</option>)}{data?.players.some(p => p.w) && <option value="Women">Women</option>}
        </select>
        <select value={sort} onChange={e => set('sort', e.target.value === 'name' ? '' : e.target.value)} aria-label="Sort">
          <option value="name">Sort by name</option><option value="country">Sort by country</option>
        </select>
      </div>
      <p className="count">{data ? `${list.length} of ${players.length} players` : 'Loading…'}</p>
      <div className="grid">
        {list.map(p => (
          <div className="pc" key={p.id}>
            <Photo player={p} lazy />
            <div><b>{p.name}</b><small>{p.country} · {p.pos}</small></div>
          </div>
        ))}
      </div>
      {data && !list.length && <p className="sub">No players match. Try a different name or country.</p>}
    </main>
  );
}
