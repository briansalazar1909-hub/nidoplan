-- Permisos por evento: todos leen y crean; solo creador e involucrados editan, borran y comentan.
-- "Involucrado" = está en assignees, o el evento es para toda la familia (assign_all).

create or replace function can_manage_event(fid uuid, creator uuid, everyone boolean, involved uuid[])
returns boolean language sql stable security definer set search_path = public as $$
  select my_member_id(fid) is not null
     and coalesce(everyone or my_member_id(fid) = creator or my_member_id(fid) = any (involved), false);
$$;

-- El creador lo fija el servidor (no se puede suplantar).
create or replace function events_set_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null then new.created_by := my_member_id(new.family_id); end if;
  return new;
end $$;
drop trigger if exists trg_events_creator on events;
create trigger trg_events_creator before insert on events
  for each row execute function events_set_creator();

-- Ni la familia ni el creador cambian (created_by solo puede quedar null al irse esa persona).
create or replace function events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.family_id <> old.family_id then
    raise exception 'No se puede cambiar la familia del evento';
  end if;
  if new.created_by is not null and new.created_by is distinct from old.created_by then
    raise exception 'No se puede cambiar el creador del evento';
  end if;
  return new;
end $$;

drop policy if exists events_member_all on events;
drop policy if exists events_insert on events;
drop policy if exists events_update on events;
drop policy if exists events_delete on events;
create policy events_insert on events for insert with check (is_family_member(family_id));
create policy events_update on events for update
  using (can_manage_event(family_id, created_by, assign_all, assignees))
  with check (is_family_member(family_id)); -- permite quitarse a uno mismo de los involucrados
create policy events_delete on events for delete
  using (can_manage_event(family_id, created_by, assign_all, assignees));

drop policy if exists msgs_insert on event_messages;
create policy msgs_insert on event_messages for insert with check (
  exists (select 1 from events e
          where e.id = event_id
            and author_id = my_member_id(e.family_id)
            and can_manage_event(e.family_id, e.created_by, e.assign_all, e.assignees)));

-- Un evento puede quedar sin involucrados si conserva creador: así, al irse alguien,
-- el evento no se abre a toda la familia.
alter table events drop constraint if exists events_check;

create or replace function remove_member(p_member_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare fid uuid;
begin
  select family_id into fid from family_members where id = p_member_id;
  if fid is null or not is_family_admin(fid) then
    raise exception 'Solo un admin puede eliminar integrantes de su familia';
  end if;
  if p_member_id = my_member_id(fid) then
    raise exception 'Para salir usa "Salir de esta familia"';
  end if;

  delete from notes where author_id = p_member_id;
  update events set created_by = null where created_by = p_member_id;
  update events
     set assignees = array_remove(assignees, p_member_id),
         assign_all = assign_all or (created_by is null and cardinality(array_remove(assignees, p_member_id)) = 0)
   where family_id = fid and p_member_id = any (assignees);
  delete from family_members where id = p_member_id;
end $$;

create or replace function leave_family(fid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_member_id(fid);
begin
  if me is null then raise exception 'No perteneces a esta familia'; end if;

  if not exists (select 1 from family_members where family_id = fid and id <> me and user_id is not null) then
    delete from notes where family_id = fid;
    delete from events where family_id = fid;
    delete from families where id = fid;
    return;
  end if;

  if not exists (select 1 from family_members
                 where family_id = fid and id <> me and role = 'admin' and user_id is not null) then
    update family_members set role = 'admin'
     where id = (select id from family_members
                 where family_id = fid and id <> me and user_id is not null
                 order by created_at limit 1);
  end if;

  delete from notes where author_id = me;
  update events set created_by = null where created_by = me;
  update events
     set assignees = array_remove(assignees, me),
         assign_all = assign_all or (created_by is null and cardinality(array_remove(assignees, me)) = 0)
   where family_id = fid and me = any (assignees);
  delete from family_members where id = me;
end $$;
