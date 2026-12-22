import { useEffect, useState } from 'react';
import { makeCtx, TEAM_MODES } from './engine.js';

export const IMGV = 2; // bump when photos change, so browsers fetch the new ones
// Photos are WebP copies made by scripts/make_webp.py: size 'w' for cards, 's' for the small avatars.
// The original JPEG (jpgOf) is the last resort when a WebP copy won't load.
export const photoURL = (id, size = 'w') => `/img/${size}/${id}.webp?v=${IMGV}`;
export const teamPhotoURL = (id, size = 'w') => `/img/teams/${size}/${id}.webp?v=${IMGV}`;
export const jpgOf = url => url.replace(/\/[ws]\/([^/?]+)\.webp/, '/$1.jpg');
// Every picture a card shows: a player's photo, a team's own photo, or its stars' photos.
export const cardPhotos = p => (p.photo ? [teamPhotoURL(p.id)] : (p.stars ? p.stars.slice(0, 4) : [p.id]).map(id => photoURL(id)));

// Photo preloader: downloads and decodes photos ahead of time, a few at a time, and keeps the most
// recent ones in memory so a card can show its photo the moment it appears. Urgent ones (the next
// pair) jump the line.
const kept = new Map();   // url -> { img, done: Promise }, oldest first
const line = [];          // jobs waiting for a free slot
let running = 0;
const SLOTS = 4, KEEP = 60;
function next() {
  while (running < SLOTS && line.length) {
    const job = line.shift();
    running++;
    job().finally(() => { running--; next(); });
  }
}
export function preload(url, urgent = false) {
  const have = kept.get(url);
  if (have) { kept.delete(url); kept.set(url, have); return have.done; }  // most recent goes last
  const img = new Image();
  let start;
  const done = new Promise(res => { start = () => { img.src = url; return img.decode().catch(() => {}).then(res); }; });
  kept.set(url, { img, done });
  if (urgent) line.unshift(start); else line.push(start);
  while (kept.size > KEEP) kept.delete(kept.keys().next().value);
  next();
  return done;
}
// Resolves once all the photos are ready, or after ms, whichever is first.
export const ready = (urls, ms) => Promise.race([Promise.all(urls.map(u => preload(u, true))), new Promise(r => setTimeout(r, ms))]);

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
// Photo credits for players and team photos, by id.
export const loadCredits = () => (creditsCache ||= Promise.all([json('/credits.json'), json('/team-credits.json').catch(() => ({}))])
  .then(([a, b]) => ({ ...a, ...b })).catch(() => { creditsCache = null; return {}; }));

export function useTitle(title) {
  useEffect(() => { document.title = title; }, [title]);
}
