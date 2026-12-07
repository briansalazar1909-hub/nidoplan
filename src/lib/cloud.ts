import type { Note } from "./notes";
import { supabase } from "./supabase";
import type { EventMessage, Family, FamilyEvent, Member } from "./types";

/** Fila cruda de PostgREST / Realtime. */
export type Row = Record<string, unknown>;

const iso = (v: unknown) => new Date(v as string).toISOString();

// ───────── Filas → tipos de la app ─────────
export const toFamily = (r: Row): Family => ({
  id: r.id as string, name: r.name as string, invite_code: r.invite_code as string,
});
export const toMember = (r: Row): Member => ({
  id: r.id as string,
  family_id: r.family_id as string,
  name: r.name as string,
  nickname: (r.nickname as string | null) ?? undefined,
  age: (r.age as number | null) ?? undefined,
  relationship: r.relationship as string,
  role: r.role as Member["role"],
  pet: (r.pet as Member["pet"] | null) ?? undefined,
});
export const toEvent = (r: Row): FamilyEvent => ({
  id: r.id as string,
  family_id: r.family_id as string,
  title: r.title as string,
  starts_at: iso(r.starts_at),
  category: r.category as FamilyEvent["category"],
  priority: r.priority as FamilyEvent["priority"],
  assign_all: r.assign_all as boolean,
  assignees: (r.assignees as string[]) ?? [],
  status: r.status as FamilyEvent["status"],
  created_by: (r.created_by as string | null) ?? null,
});
export const toMessage = (r: Row): EventMessage => ({
  id: r.id as string,
  event_id: r.event_id as string,
  author_id: r.author_id as string,
  body: r.body as string,
  created_at: iso(r.created_at),
});
export const toNote = (r: Row): Note => ({
  id: r.id as string,
  title: (r.title as string) ?? "",
  body: (r.body as string) ?? "",
  items: (r.items as Note["items"]) ?? [],
  eventId: (r.event_id as string | null) ?? null,
  authorId: r.author_id as string,
  ts: iso(r.created_at),
});

// ───────── Escrituras ─────────
type Done = PromiseLike<{ error: { message: string } | null }>;
const db = () => {
  if (!supabase) throw new Error("Supabase no configurado");
  return supabase;
};

/** Ejecuta una escritura sin bloquear la UI; los fallos van a `onError`. */
export function run(p: Done, onError: (message: string) => void) {
  p.then(
    ({ error }) => { if (error) onError(error.message); },
    (e: unknown) => onError(e instanceof Error ? e.message : "Sin conexión"),
  );
}

export const cloud = {
  insertEvent: (e: FamilyEvent, createdBy: string): Done =>
    db().from("events").insert({
      id: e.id, family_id: e.family_id, title: e.title, starts_at: e.starts_at, category: e.category,
      priority: e.priority, assign_all: e.assign_all, assignees: e.assignees, status: e.status, created_by: createdBy,
    }),
  updateEvent: (id: string, e: Pick<FamilyEvent, "title" | "starts_at" | "category" | "priority" | "assign_all" | "assignees">): Done =>
    db().from("events").update(e).eq("id", id),
  deleteEvent: (id: string): Done => db().from("events").delete().eq("id", id),
  setStatus: (id: string, status: FamilyEvent["status"]): Done =>
    db().from("events").update({ status }).eq("id", id),
  insertMember: (m: Member): Done =>
    db().from("family_members").insert({
      id: m.id, family_id: m.family_id, name: m.name, nickname: m.nickname ?? null, age: m.age ?? null,
      relationship: m.relationship, role: m.role, pet: m.pet ?? null,
    }),
  updateMember: (m: Member): Done =>
    db().from("family_members").update({
      name: m.name, nickname: m.nickname ?? null, age: m.age ?? null, relationship: m.relationship,
      role: m.role, pet: m.pet ?? null,
    }).eq("id", m.id),
  insertMessage: (m: EventMessage): Done =>
    db().from("event_messages").insert({ id: m.id, event_id: m.event_id, author_id: m.author_id, body: m.body }),
  insertNote: (n: Note, familyId: string): Done =>
    db().from("notes").insert({
      id: n.id, family_id: familyId, event_id: n.eventId, author_id: n.authorId,
      title: n.title, body: n.body, items: n.items,
    }),
  updateNote: (n: Note): Done =>
    db().from("notes").update({ event_id: n.eventId, title: n.title, body: n.body, items: n.items }).eq("id", n.id),
  deleteNote: (id: string): Done => db().from("notes").delete().eq("id", id),
};
