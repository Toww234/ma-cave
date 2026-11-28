-- Ma Cave — base de données Supabase
-- À coller en une fois dans Supabase › SQL Editor › New query, puis « Run ».

create extension if not exists pgcrypto;

-- Une cave = un foyer. Plusieurs comptes peuvent en être membres (le couple).
create table if not exists public.caves (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  code text not null unique default upper(substr(md5(gen_random_uuid()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table if not exists public.cave_members (
  cave_id uuid not null references public.caves on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (cave_id, user_id)
);

create table if not exists public.storages (
  id uuid primary key default gen_random_uuid(),
  cave_id uuid not null references public.caves on delete cascade,
  name text not null,
  type text not null check (type in ('cubes', 'grille', 'losanges')),
  config jsonb not null default '{}'::jsonb,
  position int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.bottles (
  id uuid primary key default gen_random_uuid(),
  cave_id uuid not null references public.caves on delete cascade,
  name text not null,
  producer text,
  appellation text,
  region text,
  country text,
  color text not null default 'rouge' check (color in ('rouge', 'blanc', 'rose', 'bulles', 'autre')),
  format text not null default 'standard' check (format in ('standard', 'large')),
  vintage int,
  grapes text,
  quantity int not null default 1 check (quantity >= 0),
  storage_id uuid references public.storages on delete set null,
  slots text[] not null default '{}',
  drink_from int,
  drink_until int,
  pairings text[] not null default '{}',
  serving_temp text,
  price numeric(10, 2),
  notes text,
  photo text,                       -- miniature de l'étiquette (JPEG en base64, ~30 Ko)
  sources jsonb not null default '[]'::jsonb,
  added_by uuid references auth.users default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.history (
  id uuid primary key default gen_random_uuid(),
  cave_id uuid not null references public.caves on delete cascade,
  name text not null,
  vintage int,
  color text,
  appellation text,
  rating int check (rating between 1 and 5),
  comment text,
  drunk_at timestamptz not null default now(),
  by_user uuid references auth.users default auth.uid()
);

create index if not exists bottles_cave_idx on public.bottles (cave_id);
create index if not exists storages_cave_idx on public.storages (cave_id);
create index if not exists history_cave_idx on public.history (cave_id, drunk_at desc);

-- Mise à jour automatique de updated_at
create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
drop trigger if exists bottles_touch on public.bottles;
create trigger bottles_touch before update on public.bottles for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------
-- Sécurité : chacun ne voit que les caves dont il est membre
-- ---------------------------------------------------------------
create or replace function public.is_member(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cave_members where cave_id = c and user_id = auth.uid());
$$;

alter table public.caves enable row level security;
alter table public.cave_members enable row level security;
alter table public.storages enable row level security;
alter table public.bottles enable row level security;
alter table public.history enable row level security;

drop policy if exists caves_select on public.caves;
create policy caves_select on public.caves for select to authenticated using (public.is_member(id));
drop policy if exists caves_update on public.caves;
create policy caves_update on public.caves for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists members_select on public.cave_members;
create policy members_select on public.cave_members for select to authenticated using (user_id = auth.uid() or public.is_member(cave_id));

drop policy if exists storages_all on public.storages;
create policy storages_all on public.storages for all to authenticated using (public.is_member(cave_id)) with check (public.is_member(cave_id));

drop policy if exists bottles_all on public.bottles;
create policy bottles_all on public.bottles for all to authenticated using (public.is_member(cave_id)) with check (public.is_member(cave_id));

drop policy if exists history_all on public.history;
create policy history_all on public.history for all to authenticated using (public.is_member(cave_id)) with check (public.is_member(cave_id));

-- Créer une cave (et en devenir membre)
create or replace function public.create_cave(p_name text) returns public.caves
language plpgsql security definer set search_path = public as $$
declare c public.caves;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into public.caves (name) values (coalesce(nullif(trim(p_name), ''), 'Notre cave')) returning * into c;
  insert into public.cave_members (cave_id, user_id) values (c.id, auth.uid());
  return c;
end $$;

-- Rejoindre une cave avec son code d'invitation
create or replace function public.join_cave(p_code text) returns public.caves
language plpgsql security definer set search_path = public as $$
declare c public.caves;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into c from public.caves where code = upper(trim(p_code));
  if c.id is null then raise exception 'Code inconnu'; end if;
  insert into public.cave_members (cave_id, user_id) values (c.id, auth.uid()) on conflict do nothing;
  return c;
end $$;

revoke all on function public.create_cave(text) from public, anon;
revoke all on function public.join_cave(text) from public, anon;
grant execute on function public.create_cave(text) to authenticated;
grant execute on function public.join_cave(text) to authenticated;

-- Mise à jour d'une base existante : colonne « format » (normale / large)
alter table public.bottles add column if not exists format text not null default 'standard';

-- Droits d'accès des comptes connectés (les nouveaux projets Supabase ne les donnent plus automatiquement).
-- La sécurité ligne par ligne (RLS) ci-dessus limite toujours chacun à SA cave.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.caves, public.cave_members, public.storages, public.bottles, public.history to authenticated;
grant execute on function public.is_member(uuid) to authenticated;

-- Synchronisation en direct entre les deux téléphones
do $$
begin
  begin alter publication supabase_realtime add table public.bottles; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.storages; exception when duplicate_object then null; end;
  begin alter publication supabase_realtime add table public.history; exception when duplicate_object then null; end;
end $$;
