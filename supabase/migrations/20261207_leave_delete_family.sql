-- Salir de la familia / eliminar la familia. Ejecutar en el SQL Editor (se puede repetir).

-- La guarda deja pasar la limpieza que hacen las RPC de abajo (bandera local a la transacción).
create or replace function events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if current_setting('nido.cleanup', true) = 'on' then return new; end if;
  if not is_family_admin(new.family_id) then
    if (new.family_id, new.title, new.starts_at, new.category, new.priority,
        new.assign_all, new.assignees, new.created_by)
       is distinct from
       (old.family_id, old.title, old.starts_at, old.category, old.priority,
        old.assign_all, old.assignees, old.created_by) then
      raise exception 'Solo un admin puede editar el evento';
    end if;
    if new.status = 'approved' and old.status is distinct from 'approved' then
      raise exception 'Solo un admin puede aprobar';
    end if;
  end if;
  return new;
end $$;

create or replace function delete_family(fid uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_family_admin(fid) then raise exception 'Solo un admin puede eliminar la familia'; end if;
  perform set_config('nido.cleanup', 'on', true);
  delete from notes where family_id = fid;   -- antes que eventos y miembros (notes_guard)
  delete from events where family_id = fid;  -- arrastra los mensajes
  delete from families where id = fid;       -- arrastra los miembros
end $$;

-- Borra mi perfil (con mis notas y mensajes). Si nadie más tiene cuenta, borra la familia;
-- si me voy siendo el único admin, asciende al miembro con cuenta más antiguo.
create or replace function leave_family(fid uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := my_member_id(fid);
begin
  if me is null then raise exception 'No perteneces a esta familia'; end if;
  perform set_config('nido.cleanup', 'on', true);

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
         assign_all = assign_all or cardinality(array_remove(assignees, me)) = 0
   where family_id = fid and me = any (assignees);
  delete from family_members where id = me;
end $$;

-- Solo usuarios con sesión (las sesiones anónimas usan el rol authenticated).
revoke execute on function delete_family(uuid), leave_family(uuid) from public, anon;
grant execute on function delete_family(uuid), leave_family(uuid) to authenticated;
