"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useMemo, useRef, useState } from "react";
import { radioKeys } from "@/lib/roving";
import { newItem, useNotes, type Note, type NoteItem } from "@/lib/notes";
import { useNido } from "@/lib/store";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

gsap.registerPlugin(useGSAP);

type Filter = "all" | "linked" | "general";
const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "Todas" },
  { key: "linked", label: "Vinculadas a eventos" },
  { key: "general", label: "Generales" },
];

const hhmm = (iso: string) => new Date(iso).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

/** Tab Notas: notas rápidas (texto o checklist) con vínculo opcional a un evento. */
export function NotesTab({ onOpenEvent }: { onOpenEvent: (id: string) => void }) {
  const notes = useNotes((s) => s.notes);
  const events = useNido((s) => s.events);
  const [filter, setFilter] = useState<Filter>("all");
  const [editing, setEditing] = useState<false | "new" | string>(false);
  const root = useRef<HTMLElement>(null);

  const shown = useMemo(
    () => notes.filter((n) => (filter === "all" ? true : filter === "linked" ? !!n.eventId : !n.eventId)),
    [notes, filter],
  );

  const key = `${filter}|${shown.map((n) => n.id).join()}`;
  useGSAP(
    () => {
      gsap.fromTo(".note-card", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.045, ease: "power3.out", clearProps: "opacity,transform" });
    },
    { scope: root, dependencies: [key] },
  );

  return (
    <section ref={root} aria-label="Notas">
      <div className="flex items-center justify-between">
        <h1 className="text-screen">Notas</h1>
        <button
          onClick={() => setEditing("new")}
          className="inline-flex min-h-tap items-center gap-1.5 rounded-full bg-fg px-4 text-body font-semibold text-page"
        >
          <Icon name="plus" size={16} stroke={2.4} /> Nueva nota
        </button>
      </div>

      <div role="radiogroup" aria-label="Filtrar notas" onKeyDown={radioKeys} className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {FILTERS.map((f) => (
          <button
            key={f.key} role="radio" aria-checked={filter === f.key} tabIndex={filter === f.key ? 0 : -1} onClick={() => setFilter(f.key)}
            className={`min-h-[44px] shrink-0 rounded-full border px-4 text-body font-semibold ${
              filter === f.key ? "border-fg bg-fg text-page" : "border-line bg-white/80 text-fg"
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="mt-3 space-y-[10px]">
        {shown.length === 0 && (
          <p className="glass p-6 text-center text-body text-mute">
            {filter === "linked" ? "Aún no hay notas vinculadas a eventos." : "Sin notas todavía. Toca «Nueva nota» para empezar."}
          </p>
        )}
        {shown.map((n) => (
          <NoteCard key={n.id} note={n} onEdit={() => setEditing(n.id)} onOpenEvent={onOpenEvent} />
        ))}
      </div>

      <NoteSheet target={editing} events={events} onClose={() => setEditing(false)} />
    </section>
  );
}

function NoteCard({
  note, onEdit, onOpenEvent,
}: { note: Note; onEdit: () => void; onOpenEvent: (id: string) => void }) {
  const members = useNido((s) => s.members);
  const ev = useNido((s) => s.events.find((e) => e.id === note.eventId));
  const toggle = useNotes((s) => s.toggle);
  const remove = useNotes((s) => s.remove);
  const [confirm, setConfirm] = useState(false);
  const author = members.find((m) => m.id === note.authorId);

  return (
    <article className="note-card glass p-4">
      <header className="flex items-start gap-2.5">
        {author && <Avatar member={author} size={28} />}
        <h2 className="min-w-0 flex-1 pt-0.5 text-card">{note.title || "Sin título"}</h2>
        {confirm ? (
          <span role="alertdialog" aria-label="Confirmar eliminación" className="flex shrink-0 items-center text-meta font-semibold">
            <span className="pr-1">¿Eliminar?</span>
            <button onClick={() => remove(note.id)} className="min-h-[44px] min-w-[44px] rounded-full text-error">Sí</button>
            <button onClick={() => setConfirm(false)} className="min-h-[44px] min-w-[44px] rounded-full">No</button>
          </span>
        ) : (
          <>
            <button onClick={onEdit} aria-label={`Editar ${note.title}`} className="grid min-h-[44px] min-w-[44px] place-items-center rounded-full text-mute">
              <Icon name="edit" size={16} />
            </button>
            <button onClick={() => setConfirm(true)} aria-label={`Eliminar ${note.title}`} className="grid min-h-[44px] min-w-[44px] place-items-center rounded-full text-mute">
              <Icon name="close" size={16} />
            </button>
          </>
        )}
      </header>

      {note.body && <p className="mt-2 whitespace-pre-wrap text-body">{note.body}</p>}
      {note.items.length > 0 && (
        <ul className="mt-1.5">
          {note.items.map((i) => (
            <li key={i.id}>
              <button
                onClick={() => toggle(note.id, i.id)} role="checkbox" aria-checked={i.done}
                className="flex min-h-[44px] w-full items-center gap-2.5 text-left"
              >
                <span className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${i.done ? "border-teal bg-teal text-white" : "border-fg/25 bg-white"}`}>
                  {i.done && <Icon name="check" size={13} stroke={3} />}
                </span>
                <span className={`text-body ${i.done ? "text-mute line-through" : ""}`}>{i.text}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {ev && (
        <button
          onClick={() => onOpenEvent(ev.id)}
          className="mt-2.5 inline-flex min-h-[44px] max-w-full items-center gap-1.5 rounded-full bg-violet/10 px-3.5 text-meta font-semibold text-fg"
        >
          <Icon name="calendar" size={14} className="shrink-0 text-violet-ink" />
          <span className="truncate">{ev.title} · {hhmm(ev.starts_at)}</span>
        </button>
      )}
    </article>
  );
}

/** Crear o editar una nota. */
function NoteSheet({
  target, events, onClose,
}: { target: false | "new" | string; events: { id: string; title: string; starts_at: string }[]; onClose: () => void }) {
  const note = useNotes((s) => (target && target !== "new" ? s.notes.find((n) => n.id === target) : undefined));
  return (
    <Sheet open={!!target} onClose={onClose} title={target === "new" ? "Nueva nota" : "Editar nota"}>
      {target && <NoteForm key={target} initial={note} events={events} onDone={onClose} />}
    </Sheet>
  );
}

function NoteForm({
  initial, events, onDone,
}: { initial?: Note; events: { id: string; title: string; starts_at: string }[]; onDone: () => void }) {
  const add = useNotes((s) => s.add);
  const update = useNotes((s) => s.update);
  const currentId = useNido((s) => s.currentId);
  const [title, setTitle] = useState(initial?.title ?? "");
  const [mode, setMode] = useState<"text" | "list">(initial && initial.items.length > 0 ? "list" : "text");
  const [body, setBody] = useState(initial?.body ?? "");
  const [items, setItems] = useState<NoteItem[]>(initial?.items.length ? initial.items : [newItem()]);
  const [eventId, setEventId] = useState(initial?.eventId ?? "");
  const [error, setError] = useState("");

  const sorted = useMemo(() => events.slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at)), [events]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const clean = items.filter((i) => i.text.trim()).map((i) => ({ ...i, text: i.text.trim() }));
    if (!title.trim()) return setError("Ponle un título a la nota.");
    if (mode === "text" ? !body.trim() : clean.length === 0) return setError(mode === "text" ? "Escribe algo en la nota." : "Añade al menos un elemento.");
    const draft = {
      title: title.trim(),
      body: mode === "text" ? body.trim() : "",
      items: mode === "list" ? clean : [],
      eventId: eventId || null,
    };
    if (initial) update(initial.id, draft);
    else add(draft, currentId);
    onDone();
  }

  const setItem = (id: string, text: string) => setItems((l) => l.map((i) => (i.id === id ? { ...i, text } : i)));

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div>
        <label htmlFor="n-title" className="label">Título</label>
        <input id="n-title" value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="Ej. Lista del súper" autoComplete="off" />
      </div>

      <div role="radiogroup" aria-label="Tipo de nota" onKeyDown={radioKeys} className="grid grid-cols-2 gap-1 rounded-full border border-line bg-white/70 p-1">
        {([["text", "Texto libre"], ["list", "Checklist"]] as const).map(([k, l]) => (
          <button
            key={k} type="button" role="radio" aria-checked={mode === k} tabIndex={mode === k ? 0 : -1} onClick={() => setMode(k)}
            className={`min-h-[44px] rounded-full text-body font-semibold ${mode === k ? "bg-fg text-page" : "text-fg"}`}
          >
            {l}
          </button>
        ))}
      </div>

      {mode === "text" ? (
        <div>
          <label htmlFor="n-body" className="label">Nota</label>
          <textarea
            id="n-body" value={body} onChange={(e) => setBody(e.target.value)} rows={4}
            className="field !min-h-[112px] resize-none py-3" placeholder="Escribe lo que necesites recordar…"
          />
        </div>
      ) : (
        <fieldset>
          <legend className="label">Elementos</legend>
          <div className="space-y-2">
            {items.map((i, idx) => (
              <div key={i.id} className="flex gap-2">
                <input
                  aria-label={`Elemento ${idx + 1}`} value={i.text} onChange={(e) => setItem(i.id, e.target.value)}
                  className="field flex-1" placeholder="Ej. Llevar carnet de vacunas"
                />
                <button
                  type="button" aria-label="Quitar elemento" disabled={items.length === 1}
                  onClick={() => setItems((l) => l.filter((x) => x.id !== i.id))}
                  className="grid min-h-tap min-w-tap place-items-center rounded-full text-mute disabled:opacity-40"
                >
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setItems((l) => [...l, newItem()])} className="mt-2 inline-flex min-h-tap items-center gap-1.5 text-body font-semibold text-violet-ink">
            <Icon name="plus" size={16} /> Añadir elemento
          </button>
        </fieldset>
      )}

      <div>
        <label htmlFor="n-event" className="label">Vincular a evento/compromiso</label>
        <select id="n-event" value={eventId} onChange={(e) => setEventId(e.target.value)} className="field">
          <option value="">Sin vincular (general)</option>
          {sorted.map((e) => (
            <option key={e.id} value={e.id}>
              {e.title} · {new Date(e.starts_at).toLocaleDateString("es", { day: "numeric", month: "short" })} {hhmm(e.starts_at)}
            </option>
          ))}
        </select>
      </div>

      {error && <p role="alert" className="text-body font-semibold text-error">{error}</p>}
      <button className="min-h-[48px] w-full rounded-full bg-fg text-card text-page">{initial ? "Guardar cambios" : "Guardar nota"}</button>
    </form>
  );
}
