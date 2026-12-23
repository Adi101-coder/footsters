// Where votes live. Two calls do everything: record_vote and leaderboard, the Postgres functions in
// supabase/migrations. On Vercel they run in Supabase, called over its REST API with the server-only
// key (env SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY; the browser never sees it).
// Without those, local `npm run dev` and the tests use memory.js, which behaves the same and forgets
// everything on restart. A deployed site without them refuses votes rather than pretend to keep them.
import { memoryRpc } from './memory.js';

// Accept the URL as copied from various places in Supabase: with or without /rest/v1 or a trailing slash.
const URL_ = (process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim().replace(/\/+$/, '').replace(/\/rest\/v1$/, '');
const KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '').trim();

async function supabaseRpc(name, args) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + KEY;  // legacy JWT keys also go here
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args), signal: AbortSignal.timeout(8000) });
  if (!r.ok) { const e = new Error(`supabase ${name}: ${r.status} ${(await r.text()).slice(0, 300)}`); e.status = r.status; throw e; }
  return r.json();
}

const missing = async () => { throw new Error('vote store not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY'); };

export const backend = URL_ && KEY ? 'supabase' : process.env.VERCEL ? 'none' : 'memory';
let rpc = { supabase: supabaseRpc, none: missing, memory: memoryRpc }[backend];
export const call = (name, args) => rpc(name, args);
// Tests swap in another implementation (e.g. the real SQL running in PGlite).
export const useRpc = fn => { rpc = fn; };

// For /api/health: what's set up, and in plain words what's wrong if anything is. Never returns secrets.
export async function health() {
  const kind = !KEY ? 'none' : KEY.startsWith('sb_secret_') ? 'secret' : KEY.startsWith('sb_publishable_') ? 'publishable (wrong key: use the secret one)'
    : KEY.startsWith('eyJ') ? (() => { try { return 'jwt:' + JSON.parse(Buffer.from(KEY.split('.')[1], 'base64url')).role; } catch { return 'jwt:unreadable'; } })() : 'unrecognised';
  // Names only (never values) of settings that look related, to spot a misnamed variable.
  const seen = Object.keys(process.env).filter(k => /SUPA|IP_SALT|POSTGRES/i.test(k)).sort();
  const out = { backend, env: process.env.VERCEL_ENV || 'local', url: URL_ ? new URL(URL_).host : 'not set', key: kind, settingsSeen: seen };
  if (backend !== 'supabase') return { ...out, ok: backend === 'memory', problem: backend === 'none' ? 'SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is not set for this deployment (set them, then redeploy)' : null };
  try {
    const b = await supabaseRpc('leaderboard', { p_visitor: null });
    if ((b.players || []).length && b.players[0].r === undefined)
      return { ...out, ok: false, problem: 'ratings are not set up: run supabase/migrations/20261222000000_ratings.sql in the Supabase SQL Editor' };
    if ((b.feed || []).length && b.feed[0].name === undefined)
      return { ...out, ok: false, problem: 'votes work, but names are not saved: run supabase/migrations/20261223000000_names.sql in the Supabase SQL Editor' };
    return { ...out, ok: true, problem: null };
  } catch (e) {
    const m = String(e.message);
    const problem = e.name === 'TimeoutError' || e.cause ? 'cannot reach SUPABASE_URL: check it is https://<project>.supabase.co'
      : /PGRST202|Could not find the function/.test(m) ? 'the database is not set up: run supabase/migrations/20261221000000_votes.sql in the Supabase SQL Editor'
      : e.status === 401 ? 'Supabase rejected the key: copy the secret key again into SUPABASE_SERVICE_ROLE_KEY'
      : /42501|permission denied/.test(m) ? 'the key is not the secret/service_role key (it has no permission): use the secret key'
      : 'Supabase error ' + (e.status || '') + ': ' + m.replace(/^supabase \w+: /, '').slice(0, 160);
    return { ...out, ok: false, problem };
  }
}
