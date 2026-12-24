import { useEffect, useState } from 'react';

// An anonymous random id for this browser, so the live feed can say "You" for your own picks.
export const visitorId = (() => {
  try {
    let id = localStorage.getItem('footymash.id');
    if (!id) { id = Math.random().toString(36).slice(2, 12).padEnd(10, '0'); localStorage.setItem('footymash.id', id); }
    return id;
  } catch { return ''; }
})();

const EMPTY = { players: [], countries: [], feed: [], today: 0, total: 0, online: 0 };
const POLL = 15000;
const CHECK_IN = 120000; // how often this visitor is marked as online (the count covers the last 5 minutes)
const SAVED = 'footymash.board';
let shared = { data: null, ok: false };
let checkedIn = -Infinity;
const listeners = new Set();
const saved = () => { try { return JSON.parse(localStorage.getItem(SAVED)); } catch { return null; } };

async function fetchBoard() {
  const now = Date.now(), checkIn = visitorId && now - checkedIn >= CHECK_IN;
  if (checkIn) checkedIn = now;
  try {
    const r = await fetch('/api/leaderboard' + (checkIn ? '?u=' + visitorId : ''));
    if (!r.ok) throw new Error(r.status);
    shared = { data: await r.json(), ok: true };
    try { localStorage.setItem(SAVED, JSON.stringify(shared.data)); } catch { /* private mode or full */ }
  } catch {
    if (checkIn) checkedIn = -Infinity;
    shared = { data: shared.data || saved() || EMPTY, ok: false };
  }
  listeners.forEach(f => f(shared));
}

// The community leaderboard, refreshed every 15 seconds while the tab is visible. Not after each pick: that
// doubled the requests. If the server can't answer, the last scores this browser saw stay up; ok is false,
// and panels with nothing to show say so.
export function useBoard() {
  const [state, setState] = useState(shared);
  useEffect(() => {
    listeners.add(setState);
    fetchBoard();
    const t = setInterval(() => { if (document.visibilityState === 'visible') fetchBoard(); }, POLL);
    return () => { listeners.delete(setState); clearInterval(t); };
  }, []);
  return { board: state.data || EMPTY, ok: state.ok, loaded: !!state.data };
}
export const RESTING = 'The scores are taking a breather. They\'ll be back in a moment.';

const names = typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;
export const countryName = code => {
  if (!code) return 'somewhere';
  const n = names?.of(code) || code;
  return { 'United States': 'USA', 'United Kingdom': 'UK', 'United Arab Emirates': 'UAE' }[n] || n;
};
export const flag = code => (code && /^[A-Z]{2}$/.test(code) ? String.fromCodePoint(...[...code].map(c => 0x1f1a5 + c.charCodeAt(0))) : '🌍');

export function ago(t) {
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + 'm ago';
  if (s < 86400) return Math.round(s / 3600) + 'h ago';
  return Math.round(s / 86400) + 'd ago';
}
export const plural = (n, word) => `${n.toLocaleString('en')} ${word}${n === 1 ? '' : 's'}`;
