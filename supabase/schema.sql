-- Run this in Supabase SQL Editor. Disable public sign-ups and create admin users
-- from Supabase Dashboard > Authentication > Users.
create extension if not exists pgcrypto;

create table if not exists public.listings (
  id uuid primary key default gen_random_uuid(),
  demo_source_id text,
  title text not null,
  ward text not null,
  type text not null default 'Nhà mặt tiền',
  address text not null default '',
  price numeric(12,2) not null check (price >= 0),
  area numeric(10,2) not null check (area >= 0),
  frontage numeric(8,2) not null default 0,
  floors integer not null default 0,
  bed integer not null default 0,
  bath integer not null default 0,
  dir text not null default '',
  legal text not null default '',
  status text not null default 'dangban' check (status in ('dangban','dacoc','daban','tamngung')),
  description text not null default '',
  images text[] not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.listings add column if not exists demo_source_id text;
create unique index if not exists listings_demo_source_id_key
  on public.listings (demo_source_id) where demo_source_id is not null;

create table if not exists public.customers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null,
  note text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.listing_private (
  listing_id uuid primary key references public.listings(id) on delete cascade,
  source text not null default '',
  note text not null default ''
);

-- Migrate old internal fields if this script is applied to an earlier table.
do $$
begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='listings' and column_name='source') then
    execute 'insert into public.listing_private (listing_id, source) select id, coalesce(source, '''') from public.listings on conflict (listing_id) do update set source=excluded.source';
    alter table public.listings drop column source;
  end if;
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='listings' and column_name='note') then
    execute 'insert into public.listing_private (listing_id, note) select id, coalesce(note, '''') from public.listings on conflict (listing_id) do update set note=excluded.note';
    alter table public.listings drop column note;
  end if;
end $$;

alter table public.listings enable row level security;
drop policy if exists "Public can read listings" on public.listings;
create policy "Public can read listings" on public.listings for select using (true);
drop policy if exists "Authenticated users manage listings" on public.listings;
drop policy if exists "Anyone can add listings" on public.listings;
drop policy if exists "Anyone can manage listings" on public.listings;
create policy "Anyone can manage listings" on public.listings for all to anon using (true) with check (true);
grant select, insert, update, delete on table public.listings to anon;

alter table public.customers enable row level security;
drop policy if exists "Authenticated users manage customers" on public.customers;
drop policy if exists "Anyone can manage customers" on public.customers;
create policy "Anyone can manage customers" on public.customers for all to anon using (true) with check (true);
grant select, insert, update, delete on table public.customers to anon;

alter table public.listing_private enable row level security;
drop policy if exists "Authenticated users manage listing private fields" on public.listing_private;
drop policy if exists "Anyone can manage listing private fields" on public.listing_private;
create policy "Anyone can manage listing private fields" on public.listing_private for all to anon using (true) with check (true);
grant select, insert, update, delete on table public.listing_private to anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('listing-images', 'listing-images', true, 10485760, array['image/jpeg','image/png','image/webp','image/gif'])
on conflict (id) do update set public=true, file_size_limit=10485760,
  allowed_mime_types=array['image/jpeg','image/png','image/webp','image/gif'];

drop policy if exists "Authenticated users manage listing images" on storage.objects;
drop policy if exists "Authenticated users upload listing images" on storage.objects;
drop policy if exists "Authenticated users update listing images" on storage.objects;
drop policy if exists "Authenticated users delete listing images" on storage.objects;
-- Public buckets serve images through their public URL without SELECT policies.
-- Keep object listing private; grant only the writes the app needs.
create policy "Authenticated users upload listing images" on storage.objects for insert to authenticated
  with check (bucket_id='listing-images');
create policy "Authenticated users update listing images" on storage.objects for update to authenticated
  using (bucket_id='listing-images') with check (bucket_id='listing-images');
create policy "Authenticated users delete listing images" on storage.objects for delete to authenticated
  using (bucket_id='listing-images');
drop policy if exists "Anyone can upload listing images" on storage.objects;
create policy "Anyone can upload listing images" on storage.objects for insert to anon
  with check (bucket_id='listing-images');
drop policy if exists "Anyone can update listing images" on storage.objects;
create policy "Anyone can update listing images" on storage.objects for update to anon
  using (bucket_id='listing-images') with check (bucket_id='listing-images');
drop policy if exists "Anyone can delete listing images" on storage.objects;
create policy "Anyone can delete listing images" on storage.objects for delete to anon
  using (bucket_id='listing-images');
