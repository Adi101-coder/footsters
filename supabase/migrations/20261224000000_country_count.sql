-- How many countries have voted, however many are listed (the list stops at the top 50). Run once in the
-- Supabase SQL Editor after 20261223000000_names.sql; safe to run again. It only replaces the function
-- that reads the leaderboard: no votes are changed.
begin;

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
    'countryCount', (select count(*) from countries),
    'feed',      coalesce((select json_agg(json_build_object('w', winner, 'l', loser, 'c', coalesce(country, ''),
                             't', (extract(epoch from created_at) * 1000)::bigint, 'u', coalesce(visitor, ''), 'name', coalesce(name, '')) order by id desc)
                           from (select * from votes order by id desc limit 20) f), '[]'::json),
    'today',     coalesce((select n from daily where day = (now() at time zone 'utc')::date), 0),
    'total',     coalesce((select sum(n) from daily), 0),
    'online',    (select count(*) from presence where seen > now() - interval '1 minute'));
end $$;

revoke all on function public.leaderboard(text) from public, anon, authenticated;
grant execute on function public.leaderboard(text) to service_role;

commit;
