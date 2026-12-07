import { create } from "zustand";
import { cloud, run } from "./cloud";
import { dateKey } from "./dates";
import { canManageEvent } from "./select";
import { supabase } from "./supabase";
import type { Category, EventMessage, Family, FamilyEvent, Member, Priority } from "./types";

export interface NewEvent {
  title: string;
  starts_at: string;
  category: Category;
  priority: Priority;
  assign_all: boolean;
  assignees: string[];
}
export type MemberInput = Pick<Member, "name" | "relationship"> &
  Partial<Pick<Member, "nickname" | "age" | "pet" | "role">>;

/** loading → (onboarding) → ready; error = sin sesión ni caché. */
export type AppStatus = "loading" | "onboarding" | "ready" | "error";

interface NidoState {
  mode: "local" | "cloud"; // cloud = Supabase configurado; local = sin variables, solo este dispositivo
  status: AppStatus;
  syncError: string | null;
  errorDetail: string | null; // mensaje real del fallo de arranque
  filterId: string; // "all" | Member.id
  selectedDate: string; // YYYY-MM-DD
  setFilter: (id: string) => void;
  setDate: (key: string) => void;
  addEvent: (e: NewEvent) => void;
  updateEvent: (id: string, e: NewEvent) => void;
  removeEvent: (id: string) => void;
  saveMember: (input: MemberInput, id?: string) => void;
  family: Family;
  members: Member[];
  events: FamilyEvent[];
  messages: EventMessage[];
  currentId: string; // miembro activo (local: perfil activo; cloud: mi perfil)
  setCurrent: (id: string) => void;
  complete: (eventId: string) => void;
  approve: (eventId: string) => void;
  send: (eventId: string, body: string) => void;
}

/** ¿El perfil activo puede gestionar este evento? */
const may = (s: NidoState, id: string) => {
  const ev = s.events.find((e) => e.id === id);
  return !!ev && canManageEvent(ev, s.members.find((m) => m.id === s.currentId));
};

const fail = (message: string) => useNido.setState({ syncError: message });

/**
 * Estado de la app. Sin variables de Supabase (modo local) vive en memoria + localStorage;
 * con Supabase cada acción es optimista y se escribe en la base (ver cloud.ts / sync.ts).
 * Misma semántica que los triggers/RLS de supabase/schema.sql.
 */
export const useNido = create<NidoState>((set, get) => ({
  mode: supabase ? "cloud" : "local",
  status: "loading",
  syncError: null,
  errorDetail: null,
  family: { id: "", name: "", invite_code: "" }, // vacío hasta el onboarding
  members: [],
  events: [],
  messages: [],
  currentId: "",
  filterId: "all",
  selectedDate: dateKey(new Date()),

  setCurrent: (id) => set({ currentId: id }),
  setFilter: (id) => set({ filterId: id }),
  setDate: (key) => set({ selectedDate: key }),

  addEvent: (e) => {
    const s = get();
    const ev: FamilyEvent = { ...e, id: crypto.randomUUID(), family_id: s.family.id, status: "pending", created_by: s.currentId };
    set({ events: [...s.events, ev] });
    if (s.mode === "cloud") run(cloud.insertEvent(ev, s.currentId), fail);
  },

  updateEvent: (id, e) => {
    const s = get();
    if (!may(s, id)) return;
    set({ events: s.events.map((x) => (x.id === id ? { ...x, ...e } : x)) });
    if (s.mode === "cloud") run(cloud.updateEvent(id, e), fail);
  },

  removeEvent: (id) => {
    const s = get();
    if (!may(s, id)) return;
    set({ events: s.events.filter((x) => x.id !== id), messages: s.messages.filter((m) => m.event_id !== id) });
    if (s.mode === "cloud") run(cloud.deleteEvent(id), fail);
  },

  saveMember: (input, id) => {
    const s = get();
    if (s.members.find((m) => m.id === s.currentId)?.role !== "admin") return;
    if (id) {
      const next = s.members.map((m) => (m.id === id ? { ...m, ...input } : m));
      set({ members: next });
      const m = next.find((x) => x.id === id);
      if (m && s.mode === "cloud") run(cloud.updateMember(m), fail);
    } else {
      const m: Member = { role: "member", ...input, id: crypto.randomUUID(), family_id: s.family.id };
      set({ members: [...s.members, m] });
      if (s.mode === "cloud") run(cloud.insertMember(m), fail);
    }
  },

  complete: (eventId) => {
    const s = get();
    const ev = s.events.find((e) => e.id === eventId);
    if (!ev || ev.status !== "pending" || !may(s, eventId)) return;
    set({ events: s.events.map((e) => (e.id === eventId ? { ...e, status: "completed" } : e)) });
    if (s.mode === "cloud") run(cloud.setStatus(eventId, "completed"), fail);
  },

  approve: (eventId) => {
    const s = get();
    const ev = s.events.find((e) => e.id === eventId);
    if (!ev || ev.status === "approved" || !may(s, eventId)) return;
    set({ events: s.events.map((e) => (e.id === eventId ? { ...e, status: "approved" } : e)) });
    if (s.mode === "cloud") run(cloud.setStatus(eventId, "approved"), fail);
  },

  send: (eventId, body) => {
    const text = body.trim();
    if (!text) return;
    const s = get();
    if (!may(s, eventId)) return;
    const msg: EventMessage = {
      id: crypto.randomUUID(), event_id: eventId, author_id: s.currentId, body: text, created_at: new Date().toISOString(),
    };
    set({ messages: [...s.messages, msg] });
    if (s.mode === "cloud") run(cloud.insertMessage(msg), fail);
  },
}));
