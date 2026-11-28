-- Ma Cave — journal des utilisateurs (arrivées, changements de nom / d'accès, mots de passe, retraits)
-- À coller dans Supabase › SQL Editor › New query, puis Run. Peut être relancé sans risque.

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
