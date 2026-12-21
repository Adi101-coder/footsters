// Where votes live. Two calls do everything: record_vote and leaderboard, the Postgres functions in
// supabase/migrations. On Vercel they run in Supabase, called over its REST API with the server-only
// key (env SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY or SUPABASE_SECRET_KEY; the browser never sees it).
// Without those, local `npm run dev` and the tests use memory.js, which behaves the same and forgets
// everything on restart. A deployed site without them refuses votes rather than pretend to keep them.
import { memoryRpc } from './memory.js';

const URL_ = (process.env.SUPABASE_URL || '').replace(/\/$/, '');
const KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';

async function supabaseRpc(name, args) {
  const headers = { apikey: KEY, 'Content-Type': 'application/json' };
  if (KEY.startsWith('eyJ')) headers.Authorization = 'Bearer ' + KEY;  // legacy JWT keys also go here
  const r = await fetch(`${URL_}/rest/v1/rpc/${name}`, { method: 'POST', headers, body: JSON.stringify(args), signal: AbortSignal.timeout(8000) });
  if (!r.ok) throw new Error(`supabase ${name}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

const missing = async () => { throw new Error('vote store not configured: set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY'); };

export const backend = URL_ && KEY ? 'supabase' : process.env.VERCEL ? 'none' : 'memory';
let rpc = { supabase: supabaseRpc, none: missing, memory: memoryRpc }[backend];
export const call = (name, args) => rpc(name, args);
// Tests swap in another implementation (e.g. the real SQL running in PGlite).
export const useRpc = fn => { rpc = fn; };
