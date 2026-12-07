import { create } from "zustand";
import { cloud, run } from "./cloud";
import { useNido } from "./store";

export interface NoteItem { id: string; text: string; done: boolean }
export interface Note {
  id: string;
  title: string;
  body: string; // texto libre
  items: NoteItem[]; // checklist interactiva
  eventId: string | null; // evento/compromiso vinculado
  authorId: string;
  ts: string;
}
export type NoteDraft = Pick<Note, "title" | "body" | "items" | "eventId">;

export const newItem = (text = ""): NoteItem => ({ id: crypto.randomUUID(), text, done: false });

interface NotesState {
  notes: Note[];
  add: (draft: NoteDraft, authorId: string) => string;
  update: (id: string, patch: Partial<NoteDraft>) => void;
  remove: (id: string) => void;
  toggle: (noteId: string, itemId: string) => void;
}

const fail = (m: string) => useNido.setState({ syncError: m });
const cloudOn = () => useNido.getState().mode === "cloud";

// Escritura diferida por nota (al teclear no se envía cada letra).
const pending = new Map<string, ReturnType<typeof setTimeout>>();
/** true mientras hay cambios locales sin enviar: el eco de Realtime no debe pisarlos. */
export const noteDirty = (id: string) => pending.has(id);

function saveSoon(id: string) {
  if (!cloudOn()) return;
  clearTimeout(pending.get(id));
  pending.set(
    id,
    setTimeout(() => {
      pending.delete(id);
      const n = useNotes.getState().notes.find((x) => x.id === id);
      if (n) run(cloud.updateNote(n), fail);
    }, 600),
  );
}

export const useNotes = create<NotesState>((set, get) => ({
  notes: [],
  add: (draft, authorId) => {
    const note: Note = { ...draft, id: crypto.randomUUID(), authorId, ts: new Date().toISOString() };
    set((s) => ({ notes: [note, ...s.notes] }));
    if (cloudOn()) run(cloud.insertNote(note, useNido.getState().family.id), fail);
    return note.id;
  },
  update: (id, patch) => {
    set((s) => ({ notes: s.notes.map((n) => (n.id === id ? { ...n, ...patch } : n)) }));
    saveSoon(id);
  },
  remove: (id) => {
    clearTimeout(pending.get(id));
    pending.delete(id);
    set((s) => ({ notes: s.notes.filter((n) => n.id !== id) }));
    if (cloudOn()) run(cloud.deleteNote(id), fail);
  },
  toggle: (noteId, itemId) => {
    set({
      notes: get().notes.map((n) =>
        n.id === noteId ? { ...n, items: n.items.map((i) => (i.id === itemId ? { ...i, done: !i.done } : i)) } : n,
      ),
    });
    saveSoon(noteId);
  },
}));

/** Evento borrado: sus notas quedan generales (en Supabase lo hace `on delete set null`). */
export const unlinkNotes = (eventId: string) =>
  useNotes.setState((s) => ({ notes: s.notes.map((n) => (n.eventId === eventId ? { ...n, eventId: null } : n)) }));
