-- The latest picks, for "See the latest 100" in Live votes. Run once in the Supabase SQL Editor after
-- 20261224000000_country_count.sql; safe to run again. It only adds a function that reads votes.
begin;

create or replace function public.recent_votes(p_limit integer default 100)
returns json language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object('w', winner, 'l', loser, 'c', coalesce(country, ''),
                    't', (extract(epoch from created_at) * 1000)::bigint, 'u', coalesce(visitor, ''), 'name', coalesce(name, '')) order by id desc), '[]'::json)
  from (select * from votes order by id desc limit least(greatest(coalesce(p_limit, 100), 1), 100)) f;
$$;

revoke all on function public.recent_votes(integer) from public, anon, authenticated;
grant execute on function public.recent_votes(integer) to service_role;

commit;
