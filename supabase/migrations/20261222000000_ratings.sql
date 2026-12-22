-- Ratings and champions. Run once in the Supabase SQL Editor after 20261221000000_votes.sql; safe to run again.
--
-- Ranking by wins favoured whoever gets the most match-ups: the winner stays on, so a midfielder can win
-- ten in a run while the finale players (Messi, Ronaldo) get two at most. Each player now has an Elo
-- rating instead (start 1500, K 24): beating a highly rated player earns a lot, beating a weak one little.
-- Ratings are replayed from every pick already stored, so nothing is lost. champs counts finished runs.

alter table public.tallies add column if not exists r double precision not null default 1500;
alter table public.tallies add column if not exists champs integer not null default 0;

-- Finished runs, kept only to rate-limit record_champion per IP.
create table if not exists public.champion_log (
  id bigserial primary key,
  player text not null,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists champion_log_ip_time on public.champion_log (ip_hash, created_at);
alter table public.champion_log enable row level security;
revoke all on public.champion_log from anon, authenticated;

-- One Elo step: the winner takes K * (1 - expected) from the loser.
create or replace function public.elo_step(p_w text, p_l text)
returns void language plpgsql security definer set search_path = public as $$
declare v_rw double precision; v_rl double precision; v_d double precision;
begin
  insert into tallies (id) values (p_w), (p_l) on conflict (id) do nothing;
  select r into v_rw from tallies where id = p_w for update;
  select r into v_rl from tallies where id = p_l for update;
  v_d := 24 * (1 - 1 / (1 + power(10, (v_rl - v_rw) / 400)));
  update tallies set r = r + v_d where id = p_w;
  update tallies set r = r - v_d where id = p_l;
end $$;

-- Same as before, plus the rating step.
create or replace function public.record_vote(p_w text, p_l text, p_country text, p_visitor text, p_ip_hash text, p_limit integer default 90)
returns json language plpgsql security definer set search_path = public as $$
declare
  v_a text := least(p_w, p_l);
  v_b text := greatest(p_w, p_l);
  v_aw integer; v_bw integer; v_recent integer;
begin
  if p_w is null or p_l is null or p_w = p_l then raise exception 'bad pick'; end if;
  select count(*) into v_recent from votes where ip_hash = p_ip_hash and created_at > now() - interval '1 minute';
  if v_recent >= p_limit then
    select a_wins, b_wins into v_aw, v_bw from pairs where a = v_a and b = v_b;
    return json_build_object('w', coalesce(case when p_w = v_a then v_aw else v_bw end, 0),
                             'l', coalesce(case when p_w = v_a then v_bw else v_aw end, 0), 'limited', true);
  end if;

  insert into votes (winner, loser, country, visitor, ip_hash) values (p_w, p_l, nullif(p_country, ''), nullif(p_visitor, ''), p_ip_hash);
  insert into pairs as t (a, b, a_wins, b_wins) values (v_a, v_b, (p_w = v_a)::int, (p_w = v_b)::int)
    on conflict (a, b) do update set a_wins = t.a_wins + excluded.a_wins, b_wins = t.b_wins + excluded.b_wins
    returning a_wins, b_wins into v_aw, v_bw;
  insert into tallies as t (id, w) values (p_w, 1) on conflict (id) do update set w = t.w + 1;
  insert into tallies as t (id, l) values (p_l, 1) on conflict (id) do update set l = t.l + 1;
  perform elo_step(p_w, p_l);
  if nullif(p_country, '') is not null then
    insert into countries as t (code, n) values (p_country, 1) on conflict (code) do update set n = t.n + 1;
  end if;
  insert into daily as t (day, n) values ((now() at time zone 'utc')::date, 1) on conflict (day) do update set n = t.n + 1;

  return json_build_object('w', case when p_w = v_a then v_aw else v_bw end, 'l', case when p_w = v_a then v_bw else v_aw end);
end $$;

-- A finished run: its champion gets one more title. More than p_limit from one IP in a minute: not counted.
create or replace function public.record_champion(p_id text, p_ip_hash text, p_limit integer default 6)
returns json language plpgsql security definer set search_path = public as $$
declare v_recent integer; v_c integer;
begin
  if p_id is null or p_id = '' then raise exception 'bad champion'; end if;
  select count(*) into v_recent from champion_log where ip_hash = p_ip_hash and created_at > now() - interval '1 minute';
  if v_recent >= p_limit then
    return json_build_object('c', coalesce((select champs from tallies where id = p_id), 0), 'limited', true);
  end if;
  insert into champion_log (player, ip_hash) values (p_id, p_ip_hash);
  insert into tallies as t (id, champs) values (p_id, 1) on conflict (id) do update set champs = t.champs + 1
    returning champs into v_c;
  return json_build_object('c', v_c);
end $$;

-- Players now come ranked by rating, with r (rating) and c (titles).
create or replace function public.leaderboard(p_visitor text default null)
returns json language plpgsql security definer set search_path = public as $$
begin
  if p_visitor ~ '^[a-z0-9]{6,16}$' then
    insert into presence (visitor, seen) values (p_visitor, now()) on conflict (visitor) do update set seen = now();
  end if;
  delete from presence where seen < now() - interval '5 minutes';
  return json_build_object(
    'players',   coalesce((select json_agg(json_build_object('id', id, 'w', w, 'l', l, 'r', round(r::numeric, 1), 'c', champs)
                             order by r desc, w desc, id) from tallies), '[]'::json),
    'countries', coalesce((select json_agg(json_build_object('code', code, 'n', n) order by n desc, code)
                           from (select * from countries order by n desc, code limit 50) c), '[]'::json),
    'feed',      coalesce((select json_agg(json_build_object('w', winner, 'l', loser, 'c', coalesce(country, ''),
                             't', (extract(epoch from created_at) * 1000)::bigint, 'u', coalesce(visitor, '')) order by id desc)
                           from (select * from votes order by id desc limit 20) f), '[]'::json),
    'today',     coalesce((select n from daily where day = (now() at time zone 'utc')::date), 0),
    'total',     coalesce((select sum(n) from daily), 0),
    'online',    (select count(*) from presence where seen > now() - interval '1 minute'));
end $$;

-- Replay every stored pick, oldest first, so existing votes count towards the ratings.
do $$
declare v record;
begin
  update tallies set r = 1500;
  for v in select winner, loser from votes order by id loop
    perform elo_step(v.winner, v.loser);
  end loop;
end $$;

revoke all on function public.elo_step(text, text) from public, anon, authenticated;
revoke all on function public.record_vote(text, text, text, text, text, integer) from public, anon, authenticated;
revoke all on function public.record_champion(text, text, integer) from public, anon, authenticated;
revoke all on function public.leaderboard(text) from public, anon, authenticated;
grant execute on function public.record_vote(text, text, text, text, text, integer) to service_role;
grant execute on function public.record_champion(text, text, integer) to service_role;
grant execute on function public.leaderboard(text) to service_role;
