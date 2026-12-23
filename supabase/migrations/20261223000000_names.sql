-- Voter names in the live feed. Run once in the Supabase SQL Editor after 20261222000000_ratings.sql;
-- safe to run again. The name is optional and is cleaned by the server (src/lib/name.js) before it gets here.
begin;

alter table public.votes add column if not exists name text check (char_length(name) <= 16);

-- Same as before, plus p_name. The old version goes, or a call without a name would match both.
drop function if exists public.record_vote(text, text, text, text, text, integer);
create or replace function public.record_vote(p_w text, p_l text, p_country text, p_visitor text, p_ip_hash text, p_limit integer default 90, p_name text default null)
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

  insert into votes (winner, loser, country, visitor, ip_hash, name) values (p_w, p_l, nullif(p_country, ''), nullif(p_visitor, ''), p_ip_hash, nullif(p_name, ''));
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

-- Same as before, plus the name on each pick in the feed.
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
                             't', (extract(epoch from created_at) * 1000)::bigint, 'u', coalesce(visitor, ''), 'name', coalesce(name, '')) order by id desc)
                           from (select * from votes order by id desc limit 20) f), '[]'::json),
    'today',     coalesce((select n from daily where day = (now() at time zone 'utc')::date), 0),
    'total',     coalesce((select sum(n) from daily), 0),
    'online',    (select count(*) from presence where seen > now() - interval '1 minute'));
end $$;

revoke all on function public.record_vote(text, text, text, text, text, integer, text) from public, anon, authenticated;
revoke all on function public.leaderboard(text) from public, anon, authenticated;
grant execute on function public.record_vote(text, text, text, text, text, integer, text) to service_role;
grant execute on function public.leaderboard(text) to service_role;

commit;
