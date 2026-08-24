-- Somerset Affiliate Analytics — MVP schema

create table public.links (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  slug         text not null unique,
  product_name text not null,
  created_at   timestamptz not null default now()
);

create table public.link_destinations (
  id              uuid primary key default gen_random_uuid(),
  link_id         uuid not null references public.links (id) on delete cascade,
  country_code    text,  -- ISO 3166-1 alpha-2; NULL = default/fallback
  destination_url text not null,
  constraint link_destinations_url_format
    check (destination_url ~* '^https?://'),
  constraint link_destinations_country_format
    check (country_code ~ '^[A-Z]{2}$')
);

-- exactly one fallback per link, one row per country per link
create unique index link_destinations_one_default
  on public.link_destinations (link_id) where country_code is null;
create unique index link_destinations_country_unique
  on public.link_destinations (link_id, country_code) where country_code is not null;

create table public.clicks (
  id           bigint generated always as identity primary key,
  link_id      uuid not null references public.links (id) on delete cascade,
  country_code text,
  channel      text,   -- from ?src= query param
  device_type  text,   -- mobile | tablet | desktop
  clicked_at   timestamptz not null default now()
);

create index links_user_id_idx on public.links (user_id);
create index link_destinations_link_id_idx on public.link_destinations (link_id);
create index clicks_link_id_clicked_at_idx on public.clicks (link_id, clicked_at desc);

-- ============ Row Level Security ============

alter table public.links enable row level security;
alter table public.link_destinations enable row level security;
alter table public.clicks enable row level security;

create policy "links: owner full access" on public.links
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "link_destinations: owner full access" on public.link_destinations
  for all
  using (
    exists (select 1 from public.links l
            where l.id = link_destinations.link_id and l.user_id = auth.uid())
  )
  with check (
    exists (select 1 from public.links l
            where l.id = link_destinations.link_id and l.user_id = auth.uid())
  );

create policy "clicks: owner can read" on public.clicks
  for select
  using (
    exists (select 1 from public.links l
            where l.id = clicks.link_id and l.user_id = auth.uid())
  );
-- No insert policy: only the Pages Function writes clicks, via the service
-- role key, which bypasses RLS.

-- ============ RPC: click counts for the dashboard list ============

create or replace function public.link_click_counts()
returns table (link_id uuid, clicks bigint)
language sql stable security definer set search_path = public
as $$   select c.link_id, count(*)::bigint
  from public.clicks c
  join public.links l on l.id = c.link_id
  where l.user_id = auth.uid()
  group by c.link_id;
 $$;

revoke execute on function public.link_click_counts() from anon, public;
grant execute on function public.link_click_counts() to authenticated;