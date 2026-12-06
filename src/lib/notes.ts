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

const item = (id: string, text: string, done = false): NoteItem => ({ id, text, done });
const ago = (h: number) => new Date(Date.now() - h * 36e5).toISOString();

/** Notas de ejemplo; los eventos e-1 y e-2 existen en seed.ts. */
const seedNotes: Note[] = [
  {
    id: "n-1", title: "Para la cita", body: "", eventId: "e-2", authorId: "m-mama", ts: ago(5),
    items: [item("i-1", "Llevar carnet de vacunas"), item("i-2", "Tarjeta del seguro", true), item("i-3", "Botella de agua para Leo")],
  },
  {
    id: "n-2", title: "Tarea", body: "Capítulo 4, ejercicios 1 al 6. Cuaderno rojo.", items: [], eventId: "e-1", authorId: "m-mama", ts: ago(8),
  },
  {
    id: "n-3", title: "Lista del súper", body: "", eventId: null, authorId: "m-papa", ts: ago(26),
    items: [item("i-4", "Leche"), item("i-5", "Huevos"), item("i-6", "Fruta", true), item("i-7", "Pan integral")],
  },
  {
    id: "n-4", title: "Ideas para el cumple de Leo", body: "Piñata de dinosaurios, pastel de fresa y juegos en el patio.", items: [], eventId: null, authorId: "m-mama", ts: ago(50),
  },
];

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
  notes: seedNotes,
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
