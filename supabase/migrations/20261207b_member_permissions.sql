-- Eventos y notas: todos los miembros de la familia operan sin restricción de rol.
-- Solo el admin expulsa miembros (remove_member). Se puede ejecutar más de una vez.

-- La guarda ya no distingue roles: solo impide mover un evento a otra familia.
create or replace function events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.family_id <> old.family_id then
    raise exception 'No se puede cambiar la familia del evento';
  end if;
  return new;
end $$;

drop policy if exists events_admin_write on events;
drop policy if exists events_assignee_complete on events;
drop policy if exists events_member_all on events;
create policy events_member_all on events for all
  using (is_family_member(family_id)) with check (is_family_member(family_id));

drop policy if exists notes_delete on notes;
create policy notes_delete on notes for delete using (is_family_member(family_id));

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
         assign_all = assign_all or cardinality(array_remove(assignees, p_member_id)) = 0
   where family_id = fid and p_member_id = any (assignees);
  delete from family_members where id = p_member_id; -- arrastra sus mensajes
end $$;

revoke execute on function remove_member(uuid) from public, anon;
grant execute on function remove_member(uuid) to authenticated;
