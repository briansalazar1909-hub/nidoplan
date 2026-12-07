import type { RealtimePostgresChangesPayload } from "@supabase/supabase-js";
import { toEvent, toFamily, toMember, toMessage, toNote, type Row } from "./cloud";
import { noteDirty, useNotes, type Note } from "./notes";
import { useNido } from "./store";
import { supabase } from "./supabase";
import type { Member, Pet } from "./types";

const CACHE = "nidoplan:cache:v2";
let started = false;
let persisting = false;
let channel: ReturnType<NonNullable<typeof supabase>["channel"]> | null = null;

// ───────── Respaldo local (modo local y lectura sin conexión) ─────────
interface Snapshot {
  family: ReturnType<typeof useNido.getState>["family"];
  members: ReturnType<typeof useNido.getState>["members"];
  events: ReturnType<typeof useNido.getState>["events"];
  messages: ReturnType<typeof useNido.getState>["messages"];
  currentId: string;
  notes: Note[];
}

function readCache(mode: string): Snapshot | null {
  try {
    const raw = localStorage.getItem(`${CACHE}:${mode}`);
    return raw ? (JSON.parse(raw) as Snapshot) : null;
  } catch {
    return null;
  }
}

function applySnapshot(d: Snapshot) {
  useNido.setState({ family: d.family, members: d.members, events: d.events, messages: d.messages, currentId: d.currentId });
  useNotes.setState({ notes: d.notes });
}

function persist(mode: string) {
  if (persisting) return;
  persisting = true;
  let t: ReturnType<typeof setTimeout>;
  const save = () => {
    clearTimeout(t);
    t = setTimeout(() => {
      const s = useNido.getState();
      const snap: Snapshot = {
        family: s.family, members: s.members, events: s.events,
        messages: s.messages, currentId: s.currentId, notes: useNotes.getState().notes,
      };
      try {
        localStorage.setItem(`${CACHE}:${mode}`, JSON.stringify(snap));
      } catch {
        /* almacenamiento lleno o bloqueado */
      }
    }, 300);
  };
  useNido.subscribe(save);
  useNotes.subscribe(save);
}

/** Mensaje legible de cualquier error (los de PostgREST no son instancias de Error). */
export function errText(e: unknown): string {
  return (e as { message?: string } | null)?.message || JSON.stringify(e);
}

// ───────── Arranque ─────────
/** Local: caché del dispositivo (vacía = onboarding). Con Supabase: sesión anónima → carga → Realtime. Idempotente. */
export async function bootstrap() {
  if (started) return;
  started = true;

  if (!supabase) {
    try {
      localStorage.removeItem(`${CACHE}:demo`); // datos de ejemplo de versiones anteriores
    } catch {
      /* almacenamiento bloqueado */
    }
    const c = readCache("local");
    if (c?.family?.id && c.members.length > 0) {
      applySnapshot(c);
      useNido.setState({ status: "ready" });
    } else {
      useNido.setState({ status: "onboarding" });
    }
    persist("local");
    return;
  }

  let step = "getSession";
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (!data.session) {
      step = "signInAnonymously";
      const r = await supabase.auth.signInAnonymously();
      if (r.error) throw r.error;
    }
    step = "consulta";
    await loadCloud();
  } catch (e) {
    const errorDetail = `${step}: ${errText(e)}`;
    const c = readCache("cloud");
    if (c) {
      applySnapshot(c);
      persist("cloud");
      useNido.setState({ status: "ready", syncError: `Sin conexión: mostrando los últimos datos guardados. (${errorDetail})` });
    } else {
      useNido.setState({ status: "error", syncError: "No se pudo conectar", errorDetail });
    }
  }
}

async function loadCloud() {
  const sb = supabase!;
  const { data: s } = await sb.auth.getSession();
  const uid = s.session?.user.id;
  if (!uid) throw new Error("Sin sesión");

  const mine = await sb.from("family_members").select("*").eq("user_id", uid).limit(1).maybeSingle();
  if (mine.error) throw new Error(`family_members: ${mine.error.message}`);
  if (!mine.data) {
    useNido.setState({ status: "onboarding" });
    return;
  }
  const me = mine.data as Row;
  const fid = me.family_id as string;

  const [fam, mem, ev, msg, nt] = await Promise.all([
    sb.from("families").select("*").eq("id", fid).single(),
    sb.from("family_members").select("*").eq("family_id", fid).order("created_at"),
    sb.from("events").select("*").eq("family_id", fid).order("starts_at"),
    sb.from("event_messages").select("*").order("created_at"), // RLS limita a mi familia
    sb.from("notes").select("*").eq("family_id", fid).order("created_at", { ascending: false }),
  ]);
  for (const [table, r] of Object.entries({ families: fam, family_members: mem, events: ev, event_messages: msg, notes: nt }))
    if (r.error) throw new Error(`${table}: ${r.error.message}`);

  useNido.setState({
    family: toFamily(fam.data as Row),
    members: (mem.data as Row[]).map(toMember),
    events: (ev.data as Row[]).map(toEvent),
    messages: (msg.data as Row[]).map(toMessage),
    currentId: me.id as string,
    status: "ready",
    syncError: null,
  });
  useNotes.setState({ notes: (nt.data as Row[]).map(toNote) });
  subscribe(fid);
  persist("cloud");
}

// ───────── Onboarding ─────────
export async function createFamily(familyName: string, myName: string, relationship: string, pet: Pet) {
  if (!supabase) {
    const id = crypto.randomUUID();
    const me: Member = { id: crypto.randomUUID(), family_id: id, name: myName, relationship, role: "admin", pet };
    useNido.setState({
      family: { id, name: familyName, invite_code: id.replace(/-/g, "").slice(0, 8).toUpperCase() },
      members: [me], events: [], messages: [], currentId: me.id, status: "ready", syncError: null,
    });
    useNotes.setState({ notes: [] });
    return;
  }
  const r = await supabase.rpc("create_family", { fam_name: familyName, my_name: myName, my_relationship: relationship, my_pet: pet });
  if (r.error) throw r.error;
  await loadCloud();
}

export async function joinFamily(code: string, myName: string, relationship: string, pet: Pet) {
  if (!supabase) throw new Error("Unirte con un código requiere la versión conectada (Supabase).");
  const r = await supabase.rpc("join_family", { code, my_name: myName, my_relationship: relationship, my_pet: pet });
  if (r.error) throw r.error;
  await loadCloud();
}

// ───────── Salir de la familia ─────────
/** Salir (borra mi perfil) o eliminar la familia; limpia la caché y vuelve a la bienvenida. */
export async function exitFamily(action: "leave_family" | "delete_family") {
  if (supabase) {
    const r = await supabase.rpc(action, { fid: useNido.getState().family.id });
    if (r.error) throw r.error;
    if (channel) void supabase.removeChannel(channel);
  }
  // La sesión anónima se conserva; solo se borran los datos guardados de la app.
  Object.keys(localStorage).filter((k) => k.startsWith("nidoplan:")).forEach((k) => localStorage.removeItem(k));
  window.location.replace("/"); // recarga: estado en memoria vacío y sin ?join=
}

/** Admin: expulsa a otro integrante (RPC) y refleja el cambio sin esperar a Realtime. */
export async function removeMember(id: string) {
  if (supabase) {
    const r = await supabase.rpc("remove_member", { p_member_id: id });
    if (r.error) throw r.error;
  }
  useNido.setState((s) => ({
    members: s.members.filter((m) => m.id !== id),
    messages: s.messages.filter((m) => m.author_id !== id),
    events: s.events.map((e) => {
      if (!e.assignees.includes(id)) return e;
      const assignees = e.assignees.filter((a) => a !== id);
      return { ...e, assignees, assign_all: e.assign_all || assignees.length === 0 };
    }),
    filterId: s.filterId === id ? "all" : s.filterId,
  }));
  useNotes.setState((s) => ({ notes: s.notes.filter((n) => n.authorId !== id) }));
}

// ───────── Realtime ─────────
type Change = RealtimePostgresChangesPayload<Row>;

function merge<T extends { id: string }>(list: T[], p: Change, map: (r: Row) => T, sort?: (a: T, b: T) => number): T[] {
  if (p.eventType === "DELETE") return list.filter((x) => x.id !== (p.old as Row).id);
  const item = map(p.new as Row);
  const next = list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
  return sort ? next.sort(sort) : next;
}

function subscribe(fid: string) {
  const sb = supabase!;
  if (channel) void sb.removeChannel(channel);
  const table = (t: string, filter?: string) => ({
    event: "*" as const, schema: "public", table: t, ...(filter ? { filter } : {}),
  });

  channel = sb
    .channel(`nido-${fid}`)
    .on("postgres_changes", table("events", `family_id=eq.${fid}`), (p) =>
      useNido.setState((s) => ({ events: merge(s.events, p as Change, toEvent, (a, b) => a.starts_at.localeCompare(b.starts_at)) })))
    .on("postgres_changes", table("family_members", `family_id=eq.${fid}`), (p) =>
      useNido.setState((s) => ({ members: merge(s.members, p as Change, toMember) })))
    // Sin filtro: event_messages no tiene family_id; RLS entrega solo los de mi familia.
    .on("postgres_changes", table("event_messages"), (p) =>
      useNido.setState((s) => ({ messages: merge(s.messages, p as Change, toMessage, (a, b) => a.created_at.localeCompare(b.created_at)) })))
    .on("postgres_changes", table("notes", `family_id=eq.${fid}`), (p) => {
      const c = p as Change;
      const id = ((c.eventType === "DELETE" ? c.old : c.new) as Row).id as string;
      if (noteDirty(id)) return; // hay cambios locales sin enviar
      useNotes.setState((s) => ({ notes: merge(s.notes, c, toNote, (a, b) => b.ts.localeCompare(a.ts)) }));
    })
    // Postgres Changes no filtra los DELETE: sin esto otros celulares no ven los borrados.
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "events" }, (p) => {
      const id = (p.old as Row).id;
      useNido.setState((s) => ({ events: s.events.filter((e) => e.id !== id), messages: s.messages.filter((m) => m.event_id !== id) }));
      useNotes.setState((s) => ({ notes: s.notes.map((n) => (n.eventId === id ? { ...n, eventId: null } : n)) }));
    })
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "notes" }, (p) =>
      useNotes.setState((s) => ({ notes: s.notes.filter((n) => n.id !== (p.old as Row).id) })))
    .on("postgres_changes", { event: "DELETE", schema: "public", table: "family_members" }, (p) =>
      useNido.setState((s) => ({ members: s.members.filter((m) => m.id !== (p.old as Row).id || m.id === s.currentId) })))
    .subscribe();
}
