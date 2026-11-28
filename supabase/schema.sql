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


-- =====================================================================
-- Gestion des utilisateurs, droits et journal des modifications

alter table public.cave_members add column if not exists role text not null default 'editor';
alter table public.cave_members alter column role set default 'editor';
alter table public.cave_members add column if not exists display_name text;
alter table public.cave_members drop constraint if exists cave_members_role_check;
update public.cave_members set role = 'editor' where role not in ('admin', 'editor', 'reader');
alter table public.cave_members add constraint cave_members_role_check check (role in ('admin', 'editor', 'reader'));

-- Caves existantes : le premier membre devient administrateur (s'il n'y en a pas encore)
update public.cave_members m set role = 'admin'
where not exists (select 1 from public.cave_members x where x.cave_id = m.cave_id and x.role = 'admin')
  and m.user_id = (select x.user_id from public.cave_members x where x.cave_id = m.cave_id order by x.joined_at, x.user_id limit 1);

-- Nom affiché par défaut : le prénom saisi à l'inscription, sinon le début de l'e-mail
update public.cave_members m set display_name = coalesce(nullif(u.raw_user_meta_data->>'name', ''), split_part(u.email, '@', 1))
from auth.users u where u.id = m.user_id and m.display_name is null;

create or replace function public.is_admin(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cave_members where cave_id = c and user_id = auth.uid() and role = 'admin');
$$;

create or replace function public.my_display_name() returns text
language sql stable security definer set search_path = public, auth as $$
  select coalesce(nullif(raw_user_meta_data->>'name', ''), split_part(email, '@', 1)) from auth.users where id = auth.uid();
$$;

-- Créer une cave : le créateur est administrateur
create or replace function public.create_cave(p_name text) returns public.caves
language plpgsql security definer set search_path = public as $$
declare c public.caves;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  insert into public.caves (name) values (coalesce(nullif(trim(p_name), ''), 'Notre cave')) returning * into c;
  insert into public.cave_members (cave_id, user_id, role, display_name) values (c.id, auth.uid(), 'admin', public.my_display_name());
  return c;
end $$;

-- Rejoindre une cave : utilisateur en lecture et écriture (l'administrateur peut changer ensuite)
create or replace function public.join_cave(p_code text) returns public.caves
language plpgsql security definer set search_path = public as $$
declare c public.caves;
begin
  if auth.uid() is null then raise exception 'Non connecté'; end if;
  select * into c from public.caves where code = upper(trim(p_code));
  if c.id is null then raise exception 'Code inconnu'; end if;
  insert into public.cave_members (cave_id, user_id, role, display_name)
  values (c.id, auth.uid(), 'editor', public.my_display_name()) on conflict do nothing;
  return c;
end $$;

-- Liste des membres d'une cave (avec e-mail), visible par les membres
create or replace function public.list_members(p_cave uuid)
returns table (user_id uuid, email text, display_name text, role text, joined_at timestamptz)
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_member(p_cave) then raise exception 'Accès refusé'; end if;
  return query
    select m.user_id, u.email::text, m.display_name, m.role, m.joined_at
    from public.cave_members m join auth.users u on u.id = m.user_id
    where m.cave_id = p_cave
    order by (m.role = 'admin') desc, m.joined_at;
end $$;

-- Changer le rôle : admin / editor (lecture et écriture) / reader (lecture seule). Il reste toujours un administrateur.
create or replace function public.set_member_role(p_cave uuid, p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin(p_cave) then raise exception 'Réservé aux administrateurs'; end if;
  if p_role not in ('admin', 'editor', 'reader') then raise exception 'Rôle inconnu'; end if;
  if p_role <> 'admin' and (select role from public.cave_members where cave_id = p_cave and user_id = p_user) = 'admin'
     and (select count(*) from public.cave_members where cave_id = p_cave and role = 'admin') <= 1 then
    raise exception 'Il doit rester au moins un administrateur';
  end if;
  update public.cave_members set role = p_role where cave_id = p_cave and user_id = p_user;
end $$;

-- Changer le nom affiché (administrateur, ou soi-même)
create or replace function public.set_member_name(p_cave uuid, p_user uuid, p_name text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not (public.is_admin(p_cave) or (p_user = auth.uid() and public.is_member(p_cave))) then raise exception 'Accès refusé'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Le nom ne peut pas être vide'; end if;
  update public.cave_members set display_name = trim(p_name) where cave_id = p_cave and user_id = p_user;
end $$;

revoke all on function public.list_members(uuid), public.set_member_role(uuid, uuid, text), public.set_member_name(uuid, uuid, text), public.my_display_name() from public, anon;
grant execute on function public.is_admin(uuid), public.list_members(uuid), public.set_member_role(uuid, uuid, text), public.set_member_name(uuid, uuid, text), public.create_cave(text), public.join_cave(text) to authenticated;

-- Les membres ne se modifient que par les fonctions ci-dessus
revoke insert, update, delete on public.cave_members from authenticated;

-- Supprimer un compte ne doit pas être bloqué par les bouteilles / l'historique qu'il a créés
alter table public.bottles drop constraint if exists bottles_added_by_fkey;
alter table public.bottles add constraint bottles_added_by_fkey foreign key (added_by) references auth.users on delete set null;
alter table public.history drop constraint if exists history_by_user_fkey;
alter table public.history add constraint history_by_user_fkey foreign key (by_user) references auth.users on delete set null;


-- =====================================================================
-- Droits : lecture seule / lecture et écriture / administrateur
-- =====================================================================
create or replace function public.can_write(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.cave_members where cave_id = c and user_id = auth.uid() and role in ('admin', 'editor'));
$$;
grant execute on function public.can_write(uuid) to authenticated;

drop policy if exists caves_update on public.caves;
create policy caves_update on public.caves for update to authenticated using (public.is_admin(id)) with check (public.is_admin(id));

drop policy if exists storages_all on public.storages;
drop policy if exists storages_read on public.storages;
drop policy if exists storages_admin on public.storages;
create policy storages_read on public.storages for select to authenticated using (public.is_member(cave_id));
create policy storages_admin on public.storages for all to authenticated using (public.is_admin(cave_id)) with check (public.is_admin(cave_id));

drop policy if exists bottles_all on public.bottles;
drop policy if exists bottles_read on public.bottles;
drop policy if exists bottles_write on public.bottles;
create policy bottles_read on public.bottles for select to authenticated using (public.is_member(cave_id));
create policy bottles_write on public.bottles for all to authenticated using (public.can_write(cave_id)) with check (public.can_write(cave_id));

drop policy if exists history_all on public.history;
drop policy if exists history_read on public.history;
drop policy if exists history_write on public.history;
create policy history_read on public.history for select to authenticated using (public.is_member(cave_id));
create policy history_write on public.history for insert to authenticated with check (public.can_write(cave_id));

-- =====================================================================
-- Qui a créé / modifié, et journal des modifications
-- =====================================================================
alter table public.bottles add column if not exists updated_by uuid references auth.users on delete set null;
alter table public.storages add column if not exists created_by uuid references auth.users on delete set null default auth.uid();
alter table public.storages add column if not exists updated_by uuid references auth.users on delete set null;
alter table public.storages add column if not exists updated_at timestamptz;

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); new.updated_by = auth.uid(); return new; end $$;
drop trigger if exists bottles_touch on public.bottles;
create trigger bottles_touch before update on public.bottles for each row execute function public.touch_updated_at();
drop trigger if exists storages_touch on public.storages;
create trigger storages_touch before update on public.storages for each row execute function public.touch_updated_at();

create table if not exists public.activity (
  id uuid primary key default gen_random_uuid(),
  cave_id uuid not null references public.caves on delete cascade,
  at timestamptz not null default now(),
  user_id uuid references auth.users on delete set null,
  actor_name text,
  action text not null,            -- create | update | delete | drink
  entity text not null,            -- bottle | storage
  entity_id uuid,
  label text,
  details text
);
create index if not exists activity_cave_idx on public.activity (cave_id, at desc);
alter table public.activity enable row level security;
drop policy if exists activity_read on public.activity;
create policy activity_read on public.activity for select to authenticated using (public.is_member(cave_id));
grant select on public.activity to authenticated;

create or replace function public.log_activity(p_cave uuid, p_action text, p_entity text, p_id uuid, p_label text, p_details text)
returns void language plpgsql security definer set search_path = public as $$
begin
  insert into public.activity (cave_id, user_id, actor_name, action, entity, entity_id, label, details)
  values (p_cave, auth.uid(),
          (select display_name from public.cave_members where cave_id = p_cave and user_id = auth.uid()),
          p_action, p_entity, p_id, p_label, nullif(p_details, ''));
end $$;
revoke all on function public.log_activity(uuid, text, text, uuid, text, text) from public, anon, authenticated;

create or replace function public.log_bottle() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  skip text[] := array['quantity', 'slots', 'updated_at', 'updated_by'];
  other text[] := array['name', 'quantity', 'storage_id', 'slots', 'vintage', 'color', 'format', 'updated_at', 'updated_by', 'photo'];
  det text;
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.cave_id, 'create', 'bottle', new.id, new.name, new.quantity || ' bouteille' || case when new.quantity > 1 then 's' else '' end);
    return new;
  elsif tg_op = 'DELETE' then
    perform public.log_activity(old.cave_id, 'delete', 'bottle', old.id, old.name, null);
    return old;
  end if;
  -- Une bouteille bue (quantité − 1, rien d'autre) est déjà notée par la dégustation
  if new.quantity = old.quantity - 1 and coalesce(array_length(new.slots, 1), 0) <= coalesce(array_length(old.slots, 1), 0)
     and (to_jsonb(new) - skip) = (to_jsonb(old) - skip) then return new; end if;
  det := concat_ws(', ',
    case when new.name is distinct from old.name then 'nom' end,
    case when new.quantity is distinct from old.quantity then 'quantité ' || old.quantity || ' → ' || new.quantity end,
    case when new.storage_id is distinct from old.storage_id or new.slots is distinct from old.slots then 'emplacement' end,
    case when new.vintage is distinct from old.vintage then 'millésime' end,
    case when new.color is distinct from old.color or new.format is distinct from old.format then 'type / format' end,
    case when new.photo is distinct from old.photo then 'photo' end,
    case when (to_jsonb(new) - other) is distinct from (to_jsonb(old) - other) then 'autres infos' end);
  if coalesce(det, '') <> '' then perform public.log_activity(new.cave_id, 'update', 'bottle', new.id, new.name, det); end if;
  return new;
end $$;
drop trigger if exists bottles_log on public.bottles;
create trigger bottles_log after insert or update or delete on public.bottles for each row execute function public.log_bottle();

create or replace function public.log_storage() returns trigger
language plpgsql security definer set search_path = public as $$
declare det text;
begin
  if tg_op = 'INSERT' then
    perform public.log_activity(new.cave_id, 'create', 'storage', new.id, new.name, null); return new;
  elsif tg_op = 'DELETE' then
    perform public.log_activity(old.cave_id, 'delete', 'storage', old.id, old.name, null); return old;
  end if;
  det := concat_ws(', ',
    case when new.name is distinct from old.name then 'nom (' || old.name || ' → ' || new.name || ')' end,
    case when new.type is distinct from old.type then 'type' end,
    case when new.config is distinct from old.config then 'dimensions' end);
  if coalesce(det, '') <> '' then perform public.log_activity(new.cave_id, 'update', 'storage', new.id, new.name, det); end if;
  return new;
end $$;
drop trigger if exists storages_log on public.storages;
create trigger storages_log after insert or update or delete on public.storages for each row execute function public.log_storage();

create or replace function public.log_drink() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.log_activity(new.cave_id, 'drink', 'bottle', null, new.name || coalesce(' ' || new.vintage, ''),
    case when new.rating is not null then new.rating || '/5' end);
  return new;
end $$;
drop trigger if exists history_log on public.history;
create trigger history_log after insert on public.history for each row execute function public.log_drink();

-- =====================================================================
-- Dégustations modifiables et bouteilles offertes

-- Une dégustation est reliée à sa bouteille ; une sortie peut être « bue » ou « offerte »
alter table public.history add column if not exists bottle_id uuid references public.bottles on delete set null;
alter table public.history add column if not exists kind text not null default 'drink';
alter table public.history add column if not exists recipient text;
alter table public.history drop constraint if exists history_kind_check;
alter table public.history add constraint history_kind_check check (kind in ('drink', 'gift'));
create index if not exists history_bottle_idx on public.history (bottle_id);

-- Bouteille reçue en cadeau : de la part de qui
alter table public.bottles add column if not exists gift_from text;

-- Anciennes dégustations : on les relie à leur bouteille (même nom et même millésime)
update public.history h set bottle_id = b.id
from public.bottles b
where h.bottle_id is null and b.cave_id = h.cave_id and b.name = h.name and b.vintage is not distinct from h.vintage;

-- Modifier / supprimer une dégustation : la sienne (si on a l'écriture), ou toutes pour un administrateur
drop policy if exists history_edit on public.history;
create policy history_edit on public.history for update to authenticated
  using ((by_user = auth.uid() and public.can_write(cave_id)) or public.is_admin(cave_id))
  with check ((by_user = auth.uid() and public.can_write(cave_id)) or public.is_admin(cave_id));
drop policy if exists history_delete on public.history;
create policy history_delete on public.history for delete to authenticated
  using ((by_user = auth.uid() and public.can_write(cave_id)) or public.is_admin(cave_id));
grant select, insert, update, delete on public.history to authenticated;

-- Journal : bue / offerte, et modification ou suppression d'une dégustation
create or replace function public.log_drink() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.kind = 'gift' then
    perform public.log_activity(new.cave_id, 'gift', 'bottle', new.bottle_id, new.name || coalesce(' ' || new.vintage, ''),
      case when new.recipient is not null then 'à ' || new.recipient end);
  else
    perform public.log_activity(new.cave_id, 'drink', 'bottle', new.bottle_id, new.name || coalesce(' ' || new.vintage, ''),
      case when new.rating is not null then new.rating || '/5' end);
  end if;
  return new;
end $$;

create or replace function public.log_tasting_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare det text;
begin
  if tg_op = 'DELETE' then
    perform public.log_activity(old.cave_id, 'delete', 'tasting', old.bottle_id, old.name || coalesce(' ' || old.vintage, ''), null);
    return old;
  end if;
  det := concat_ws(', ',
    case when new.rating is distinct from old.rating then 'note ' || coalesce(old.rating || '/5', 'aucune') || ' → ' || coalesce(new.rating || '/5', 'aucune') end,
    case when new.comment is distinct from old.comment then 'commentaire' end,
    case when new.drunk_at is distinct from old.drunk_at then 'date' end,
    case when new.kind is distinct from old.kind or new.recipient is distinct from old.recipient then 'bue / offerte' end);
  if coalesce(det, '') <> '' then
    perform public.log_activity(new.cave_id, 'update', 'tasting', new.bottle_id, new.name || coalesce(' ' || new.vintage, ''), det);
  end if;
  return new;
end $$;
drop trigger if exists history_change_log on public.history;
create trigger history_change_log after update or delete on public.history for each row execute function public.log_tasting_change();

-- =====================================================================
-- Journal des utilisateurs
create or replace function public.role_label(r text) returns text language sql immutable as $$
  select case r when 'admin' then 'Administrateur' when 'editor' then 'Lecture et écriture' when 'reader' then 'Lecture seule' else r end;
$$;

create or replace function public.log_member() returns trigger
language plpgsql security definer set search_path = public as $$
declare det text;
begin
  if tg_op = 'INSERT' then
    if new.role = 'admin' and (select count(*) from public.cave_members where cave_id = new.cave_id) = 1 then
      perform public.log_activity(new.cave_id, 'create', 'cave', new.cave_id, (select name from public.caves where id = new.cave_id), null);
    else
      perform public.log_activity(new.cave_id, 'join', 'user', new.user_id, new.display_name, public.role_label(new.role));
    end if;
    return new;
  end if;
  det := concat_ws(', ',
    case when new.display_name is distinct from old.display_name then 'nom : ' || coalesce(old.display_name, '—') || ' → ' || coalesce(new.display_name, '—') end,
    case when new.role is distinct from old.role then 'accès : ' || public.role_label(old.role) || ' → ' || public.role_label(new.role) end);
  if coalesce(det, '') <> '' then
    perform public.log_activity(new.cave_id, 'update', 'user', new.user_id, coalesce(new.display_name, old.display_name), det);
  end if;
  return new;
end $$;
drop trigger if exists cave_members_log on public.cave_members;
create trigger cave_members_log after insert or update on public.cave_members for each row execute function public.log_member();

-- Changement de son propre mot de passe (fait depuis l'appli) : on le note dans le journal
create or replace function public.log_own_password(p_cave uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.is_member(p_cave) then raise exception 'Accès refusé'; end if;
  perform public.log_activity(p_cave, 'update', 'user', auth.uid(),
    (select display_name from public.cave_members where cave_id = p_cave and user_id = auth.uid()), 'mot de passe');
end $$;
revoke all on function public.log_own_password(uuid) from public, anon;
grant execute on function public.log_own_password(uuid) to authenticated;
