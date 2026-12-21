import { useEffect, useState } from 'react';
import { makeCtx, TEAM_MODES } from './engine.js';

export const IMGV = 1; // bump when photos change, so browsers fetch the new ones
export const photoURL = id => `/img/${id}.jpg?v=${IMGV}`;

const json = url => fetch(url).then(r => { if (!r.ok) throw new Error(url + ' ' + r.status); return r.json(); });
let cache = null;

// Players, stats, rivalries and peak teams, fetched once and shared by every page.
// ctx is the players game, teamCtx the peak-teams game; byId finds either (for votes and the feed).
export function loadData() {
  cache ||= Promise.all([json('/players.json'), json('/stats.json').catch(() => ({})), json('/rivalries.json').catch(() => []), json('/teams.json').catch(() => [])])
    .then(([players, stats, rivalries, teams]) => {
      const ctx = makeCtx(players, stats, rivalries);
      const teamCtx = makeCtx(teams, {}, [], { modes: TEAM_MODES, last: 'club' });
      return { players, stats, teams, ctx, teamCtx, byId: { ...ctx.byId, ...teamCtx.byId } };
    })
    .catch(e => { cache = null; throw e; });
  return cache;
}

export function useData() {
  const [state, setState] = useState({ data: null, error: false });
  useEffect(() => {
    let live = true;
    loadData().then(data => live && setState({ data, error: false }), () => live && setState({ data: null, error: true }));
    return () => { live = false; };
  }, []);
  return state;
}

let creditsCache = null;
export const loadCredits = () => (creditsCache ||= json('/credits.json').catch(() => { creditsCache = null; return {}; }));

export function useTitle(title) {
  useEffect(() => { document.title = title; }, [title]);
}
