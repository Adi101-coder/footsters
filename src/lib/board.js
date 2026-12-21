import { useCallback, useEffect, useState } from 'react';

// An anonymous random id for this browser, so the live feed can say "You" for your own picks.
export const visitorId = (() => {
  try {
    let id = localStorage.getItem('footymash.id');
    if (!id) { id = Math.random().toString(36).slice(2, 12).padEnd(10, '0'); localStorage.setItem('footymash.id', id); }
    return id;
  } catch { return ''; }
})();

const EMPTY = { players: [], countries: [], feed: [], today: 0, total: 0, online: 0 };
const POLL = 10000;
let shared = { data: null, ok: false };
const listeners = new Set();

async function fetchBoard() {
  try {
    const r = await fetch('/api/leaderboard' + (visitorId ? '?u=' + visitorId : ''), { cache: 'no-store' });
    if (!r.ok) throw new Error(r.status);
    shared = { data: await r.json(), ok: true };
  } catch {
    shared = { data: shared.data || EMPTY, ok: false };
  }
  listeners.forEach(f => f(shared));
}

// The community leaderboard, refreshed every 10 seconds while the tab is visible and right after a pick.
// ok is false when there's no vote server (e.g. a static preview), in which case panels say so.
export function useBoard() {
  const [state, setState] = useState(shared);
  useEffect(() => {
    listeners.add(setState);
    fetchBoard();
    const t = setInterval(() => { if (document.visibilityState === 'visible') fetchBoard(); }, POLL);
    return () => { listeners.delete(setState); clearInterval(t); };
  }, []);
  const refresh = useCallback(() => fetchBoard(), []);
  return { board: state.data || EMPTY, ok: state.ok, loaded: !!state.data, refresh };
}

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
