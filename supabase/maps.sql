-- Supabase project "catan-map-gen": the table and functions behind short map codes.
-- Already applied to the project; kept here so the setup can be rebuilt.
create table public.maps (
  id text primary key check (id ~ '^[a-z0-9]{6}$'),
  code text not null unique check (length(code) between 10 and 600 and code like 'C-%'),
  created_at timestamptz not null default now()
);
alter table public.maps enable row level security;
-- No direct table access for visitors: only the two functions below.
revoke all on public.maps from anon, authenticated;

-- Save a custom map's full code; returns its short id. The same map always gets the same id.
create or replace function public.save_map(map_code text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  new_id text;
  found text;
begin
  if map_code is null or length(map_code) not between 10 and 600 or map_code not like 'C-%' or map_code !~ '^[A-Za-z0-9._~-]+$' then
    raise exception 'not a map code';
  end if;
  select id into found from maps where code = map_code;
  if found is not null then return found; end if;
  for i in 1..10 loop
    new_id := array_to_string(array(select substr('abcdefghijklmnopqrstuvwxyz0123456789', 1 + floor(random() * 36)::int, 1) from generate_series(1, 6)), '');
    begin
      insert into maps (id, code) values (new_id, map_code);
      return new_id;
    exception when unique_violation then
      select id into found from maps where code = map_code;
      if found is not null then return found; end if;
    end;
  end loop;
  raise exception 'could not make an id';
end;
$$;

-- Look up a map by its short id.
create or replace function public.get_map(map_id text)
returns text
language sql
stable
security definer
set search_path = public
as $$
  select code from maps where id = lower(map_id);
$$;

revoke all on function public.save_map(text) from public;
revoke all on function public.get_map(text) from public;
grant execute on function public.save_map(text) to anon, authenticated;
grant execute on function public.get_map(text) to anon, authenticated;
