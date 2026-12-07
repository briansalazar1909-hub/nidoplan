-- NidoPlan — esquema Supabase (Postgres) con RLS y Realtime.
-- Ejecutar completo, de una vez, en el SQL Editor de un proyecto NUEVO.
-- Requiere: Authentication → Providers → "Allow anonymous sign-ins" activado
-- (la app inicia sesión anónima y el usuario se une con código de invitación).
create extension if not exists pgcrypto;

-- ───────── Enums ─────────
create type member_role as enum ('admin', 'member');
create type event_priority as enum ('normal', 'important', 'urgent');
create type event_status as enum ('pending', 'completed', 'approved');
create type event_category as enum ('school', 'health', 'home', 'sport', 'social', 'other');
create type pet_kind as enum ('mochi', 'bunny', 'dango', 'tofu');

-- ───────── Tablas ─────────
create table families (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  invite_code text not null unique
              default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  created_by  uuid references auth.users(id) on delete set null,
  created_at  timestamptz not null default now()
);

-- Perfiles de la tribu (la app los llama "members")
create table family_members (
  id           uuid primary key default gen_random_uuid(),
  family_id    uuid not null references families(id) on delete cascade,
  user_id      uuid references auth.users(id) on delete set null, -- null = niño sin cuenta
  name         text not null,
  nickname     text,
  age          int check (age between 0 and 120),
  relationship text not null,              -- mamá, papá, hijo, abuela…
  role         member_role not null default 'member',
  pet          pet_kind,                   -- mochi | bunny | dango | tofu
  created_at   timestamptz not null default now(),
  unique (family_id, user_id)
);
create index on family_members (user_id);
create index on family_members (family_id);

-- Compromisos. Las notas/checklists adjuntas viven en `notes` (event_id).
create table events (
  id          uuid primary key default gen_random_uuid(),
  family_id   uuid not null references families(id) on delete cascade,
  title       text not null check (length(title) between 1 and 200),
  starts_at   timestamptz not null,
  category    event_category not null default 'other',
  priority    event_priority not null default 'normal',
  assign_all  boolean not null default false,        -- true = toda la familia
  assignees   uuid[] not null default '{}',          -- family_members.id
  status      event_status not null default 'pending',
  created_by  uuid references family_members(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (assign_all or cardinality(assignees) > 0)
);
create index on events (family_id, starts_at);

-- Chat por evento
create table event_messages (
  id         uuid primary key default gen_random_uuid(),
  event_id   uuid not null references events(id) on delete cascade,
  author_id  uuid not null references family_members(id) on delete cascade,
  body       text not null check (length(body) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index on event_messages (event_id, created_at);

-- Notas libres (event_id null) o vinculadas a un compromiso.
-- items = checklist: [{ "id": "…", "text": "…", "done": false }]
create table notes (
  id         uuid primary key default gen_random_uuid(),
  family_id  uuid not null references families(id) on delete cascade,
  event_id   uuid references events(id) on delete set null,
  author_id  uuid not null references family_members(id) on delete cascade,
  title      text not null default '' check (length(title) <= 120),
  body       text not null default '' check (length(body) <= 5000),
  items      jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index on notes (family_id, created_at desc);
create index on notes (event_id);

-- ───────── Helpers RLS ─────────
create or replace function is_family_member(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from family_members where family_id = fid and user_id = auth.uid());
$$;

create or replace function is_family_admin(fid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from family_members
                 where family_id = fid and user_id = auth.uid() and role = 'admin');
$$;

create or replace function my_member_id(fid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select id from family_members where family_id = fid and user_id = auth.uid();
$$;

-- ───────── RPC: crear / unirse a familia ─────────
drop function if exists create_family(text, text, text);
create or replace function create_family(fam_name text, my_name text, my_relationship text, my_pet pet_kind default 'mochi')
returns families language plpgsql security definer set search_path = public as $$
declare f families;
begin
  if auth.uid() is null then raise exception 'Sesión requerida'; end if;
  insert into families (name, created_by) values (fam_name, auth.uid()) returning * into f;
  insert into family_members (family_id, user_id, name, relationship, role, pet)
  values (f.id, auth.uid(), my_name, my_relationship, 'admin', my_pet);
  return f;
end $$;

drop function if exists join_family(text, text, text);
create or replace function join_family(code text, my_name text, my_relationship text, my_pet pet_kind default 'mochi')
returns family_members language plpgsql security definer set search_path = public as $$
declare f families; m family_members;
begin
  if auth.uid() is null then raise exception 'Sesión requerida'; end if;
  select * into f from families where invite_code = upper(code);
  if not found then raise exception 'Código de invitación inválido'; end if;
  insert into family_members (family_id, user_id, name, relationship, role, pet)
  values (f.id, auth.uid(), my_name, my_relationship, 'member', my_pet)
  returning * into m;
  return m;
end $$;

-- ───────── RPC: salir de la familia ─────────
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

-- ───────── RPC: expulsar integrante (solo admin) ─────────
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

-- ───────── Guardas (triggers) ─────────
-- La guarda ya no distingue roles: solo impide mover un evento a otra familia.
create or replace function events_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.family_id <> old.family_id then
    raise exception 'No se puede cambiar la familia del evento';
  end if;
  return new;
end $$;
create trigger trg_events_guard before update on events
  for each row execute function events_guard();

-- La nota y su evento/autor deben pertenecer a la misma familia; el autor no cambia.
create or replace function notes_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.event_id is not null
     and not exists (select 1 from events e where e.id = new.event_id and e.family_id = new.family_id) then
    raise exception 'El evento no pertenece a la familia';
  end if;
  if not exists (select 1 from family_members m where m.id = new.author_id and m.family_id = new.family_id) then
    raise exception 'El autor no pertenece a la familia';
  end if;
  if tg_op = 'UPDATE' then
    if new.author_id <> old.author_id or new.family_id <> old.family_id then
      raise exception 'No se puede cambiar el autor ni la familia';
    end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger trg_notes_guard before insert or update on notes
  for each row execute function notes_guard();

-- ───────── RLS ─────────
alter table families       enable row level security;
alter table family_members enable row level security;
alter table events         enable row level security;
alter table event_messages enable row level security;
alter table notes          enable row level security;

-- families
create policy families_select on families for select using (is_family_member(id));
create policy families_update on families for update using (is_family_admin(id));

-- family_members
create policy members_select on family_members for select using (is_family_member(family_id));
create policy members_admin_write on family_members for all
  using (is_family_admin(family_id)) with check (is_family_admin(family_id));

-- events: cualquier miembro de la familia crea, edita, aprueba, completa y borra
create policy events_member_all on events for all
  using (is_family_member(family_id)) with check (is_family_member(family_id));

-- event_messages: lectura para la familia; escribe solo como uno mismo
create policy msgs_select on event_messages for select using (
  exists (select 1 from events e where e.id = event_id and is_family_member(e.family_id)));
create policy msgs_insert on event_messages for insert with check (
  exists (select 1 from events e
          where e.id = event_id and is_family_member(e.family_id)
            and author_id = my_member_id(e.family_id)));
create policy msgs_delete on event_messages for delete using (
  exists (select 1 from events e
          where e.id = event_id
            and (author_id = my_member_id(e.family_id) or is_family_admin(e.family_id))));

-- notes: la familia lee, edita y borra; crea como uno mismo
create policy notes_select on notes for select using (is_family_member(family_id));
create policy notes_insert on notes for insert with check (
  is_family_member(family_id) and author_id = my_member_id(family_id));
create policy notes_update on notes for update
  using (is_family_member(family_id)) with check (is_family_member(family_id));
create policy notes_delete on notes for delete using (is_family_member(family_id));

-- ───────── Permisos de tabla (RLS decide qué filas) ─────────
-- Sin estos grant la app recibe "permission denied for table …".
grant usage on schema public to authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;
grant usage, select on all sequences in schema public to authenticated;
alter default privileges in schema public grant select, insert, update, delete on tables to authenticated;

-- ───────── Realtime (sincronización en vivo entre celulares) ─────────
alter publication supabase_realtime add table events, event_messages, notes, family_members;
