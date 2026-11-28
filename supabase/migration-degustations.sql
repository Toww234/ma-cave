-- Ma Cave — dégustations modifiables et bouteilles offertes
-- À coller dans Supabase › SQL Editor › New query, puis Run (après migration-utilisateurs.sql).
-- Peut être relancé sans risque. L'avertissement « destructive operations » est normal :
-- il ne concerne que le remplacement de règles, aucune donnée n'est supprimée.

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
