"use client";

import { useEffect, useRef, useState } from "react";
import { newItem, unlinkNotes, useNotes, type Note } from "@/lib/notes";
import { canManageEvent, CATEGORY_LABEL, PRIORITY_LABEL, PRIORITY_TINT } from "@/lib/select";
import { useNido } from "@/lib/store";
import type { FamilyEvent } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

/** Detalle de evento: cabecera, notas/checklist editables y chat de la familia. */
export function EventDetailSheet({
  eventId, onClose, onEdit,
}: { eventId: string | null; onClose: () => void; onEdit: (id: string) => void }) {
  const ev = useNido((s) => s.events.find((e) => e.id === eventId));
  return (
    <Sheet open={!!ev} onClose={onClose} title={ev?.title ?? "Evento"}>
      {ev && <Body key={ev.id} ev={ev} onClose={onClose} onEdit={onEdit} />}
    </Sheet>
  );
}

function Body({ ev, onClose, onEdit }: { ev: FamilyEvent; onClose: () => void; onEdit: (id: string) => void }) {
  const members = useNido((s) => s.members);
  const messages = useNido((s) => s.messages);
  const currentId = useNido((s) => s.currentId);
  const send = useNido((s) => s.send);
  const removeEvent = useNido((s) => s.removeEvent);
  const [asking, setAsking] = useState(false);
  const [draft, setDraft] = useState("");
  const end = useRef<HTMLLIElement>(null);

  const who = ev.assign_all ? members : members.filter((m) => ev.assignees.includes(m.id));
  const canManage = canManageEvent(ev, members.find((m) => m.id === currentId));
  const thread = messages.filter((m) => m.event_id === ev.id);
  const when = new Date(ev.starts_at);
  const date = when.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
  const time = when.toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

  useEffect(() => {
    end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [thread.length]);

  return (
    <div className="space-y-5">
      {/* Cabecera */}
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-body text-mute">
            <Icon name="calendar" size={15} />
            <span className="first-letter:uppercase">{date}</span> · {time}
          </span>
          <span className="rounded-full border border-fg/10 px-2.5 py-0.5 text-meta font-semibold text-fg" style={{ background: PRIORITY_TINT[ev.priority] }}>
            {PRIORITY_LABEL[ev.priority]}
          </span>
          <span className="text-meta text-mute">{CATEGORY_LABEL[ev.category]}</span>
        </div>
        <div className="mt-3 flex items-center gap-2.5">
          <div className="flex -space-x-2">{who.map((m) => <Avatar key={m.id} member={m} size={30} />)}</div>
          <span className="min-w-0 truncate text-meta text-mute">
            {ev.assign_all ? "Toda la tribu" : who.map((m) => m.nickname ?? m.name).join(", ")}
          </span>
        </div>
      </div>

      {!canManage ? null : asking ? (
        <div role="alertdialog" aria-label="Eliminar evento" className="glass p-3">
          <p className="text-body font-semibold">¿Eliminar este evento?</p>
          <p className="text-meta text-mute">Se borra su chat. Las notas se conservan sin vínculo.</p>
          <div className="mt-2 flex gap-2">
            <button
              onClick={() => { onClose(); removeEvent(ev.id); unlinkNotes(ev.id); }}
              className="min-h-tap flex-1 rounded-full bg-error text-body font-semibold text-white"
            >
              Eliminar
            </button>
            <button onClick={() => setAsking(false)} className="min-h-tap flex-1 rounded-full bg-fg/[0.07] text-body font-semibold">
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="flex gap-2">
          <button onClick={() => onEdit(ev.id)} className="inline-flex min-h-tap flex-1 items-center justify-center gap-2 rounded-full bg-fg/[0.07] text-body font-semibold">
            <Icon name="edit" size={16} /> Editar
          </button>
          <button onClick={() => setAsking(true)} className="inline-flex min-h-tap flex-1 items-center justify-center gap-2 rounded-full border border-error/30 text-body font-semibold text-error">
            <Icon name="close" size={16} /> Eliminar
          </button>
        </div>
      )}

      <NotesBlock eventId={ev.id} />

      {/* Chat */}
      <section aria-label="Chat del evento">
        <h3 className="label">Chat familiar</h3>
        <ul className="flex max-h-[34dvh] min-h-[96px] flex-col gap-2.5 overflow-y-auto pb-1" aria-live="polite">
          {thread.length === 0 && <li className="py-5 text-center text-body text-mute">Aún no hay mensajes. ¡Rompe el hielo!</li>}
          {thread.map((m) => {
            const a = members.find((x) => x.id === m.author_id);
            const mine = m.author_id === currentId;
            const avatar = a && <Avatar member={a} size={26} />;
            return (
              <li key={m.id} className={`flex items-end gap-2 ${mine ? "flex-row-reverse" : ""}`}>
                {avatar}
                <div className={`flex max-w-[78%] flex-col ${mine ? "items-end" : "items-start"}`}>
                  {!mine && <span className="mb-0.5 px-1 text-meta text-mute">{a?.nickname ?? a?.name}</span>}
                  <p className={`rounded-[18px] px-3.5 py-2 text-body ${mine ? "rounded-br-md bg-fg text-page" : "rounded-bl-md border border-line bg-white/80 text-fg"}`}>
                    {m.body}
                  </p>
                </div>
              </li>
            );
          })}
          <li ref={end} aria-hidden />
        </ul>

        {canManage ? (
        <form
          className="mt-2 flex gap-2"
          onSubmit={(e) => { e.preventDefault(); if (draft.trim()) send(ev.id, draft); setDraft(""); }}
        >
          <label htmlFor="chat-msg" className="sr-only">Mensaje</label>
          <input id="chat-msg" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Escribe un mensaje…" className="field flex-1 !rounded-full" />
          <button aria-label="Enviar" className="grid min-h-tap min-w-tap place-items-center rounded-full bg-fg text-page">
            <Icon name="send" size={18} />
          </button>
        </form>
        ) : (
          <p className="mt-2 flex items-center gap-2 rounded-2xl bg-fg/[0.05] p-3 text-meta text-mute">
            <Icon name="lock" size={15} className="shrink-0" /> Solo el creador y los involucrados en este compromiso pueden comentar.
          </p>
        )}
      </section>
    </div>
  );
}

/** Notas y checklist vinculados al evento (editables en el lugar). */
function NotesBlock({ eventId }: { eventId: string }) {
  const currentId = useNido((s) => s.currentId);
  const all = useNotes((s) => s.notes);
  const add = useNotes((s) => s.add);
  const update = useNotes((s) => s.update);
  const toggle = useNotes((s) => s.toggle);
  const linked = all.filter((n) => n.eventId === eventId);
  const [text, setText] = useState("");

  function addItem(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    const first = linked[0];
    if (first) update(first.id, { items: [...first.items, newItem(t)] });
    else add({ title: "Notas del evento", body: "", items: [newItem(t)], eventId }, currentId);
    setText("");
  }

  return (
    <section aria-label="Notas y pendientes">
      <h3 className="label">Notas y pendientes</h3>
      <div className="space-y-2">
        {linked.map((n) => <NoteBlock key={n.id} note={n} onToggle={toggle} onChange={update} />)}
      </div>
      <form onSubmit={addItem} className="mt-2 flex gap-2">
        <label htmlFor="note-add" className="sr-only">Añadir pendiente</label>
        <input id="note-add" value={text} onChange={(e) => setText(e.target.value)} placeholder="Añadir pendiente, ej. Llevar carnet de vacunas" className="field flex-1" />
        <button aria-label="Añadir" className="grid min-h-tap min-w-tap place-items-center rounded-full border border-line bg-white/80 text-fg">
          <Icon name="plus" size={18} />
        </button>
      </form>
    </section>
  );
}

function NoteBlock({
  note, onToggle, onChange,
}: {
  note: Note;
  onToggle: (noteId: string, itemId: string) => void;
  onChange: (id: string, patch: Partial<Pick<Note, "body" | "items">>) => void;
}) {
  return (
    <div className="rounded-2xl border border-line bg-white/70 p-3">
      <p className="mb-1 text-card">{note.title}</p>
      <ul>
        {note.items.map((i) => (
          <li key={i.id} className="flex min-h-[44px] items-center gap-2">
            <button
              type="button" role="checkbox" aria-checked={i.done} aria-label={`Marcar ${i.text}`} onClick={() => onToggle(note.id, i.id)}
              className="relative grid h-6 w-6 shrink-0 place-items-center before:absolute before:-inset-2.5 before:content-['']"
            >
              <span className={`grid h-5 w-5 place-items-center rounded-md border ${i.done ? "border-teal bg-teal text-white" : "border-fg/25 bg-white"}`}>
                {i.done && <Icon name="check" size={13} stroke={3} />}
              </span>
            </button>
            <input
              aria-label="Editar pendiente" value={i.text}
              onChange={(e) => onChange(note.id, { items: note.items.map((x) => (x.id === i.id ? { ...x, text: e.target.value } : x)) })}
              className={`min-w-0 flex-1 bg-transparent py-2 text-body outline-none ${i.done ? "text-mute line-through" : ""}`}
            />
            <button
              type="button" aria-label="Quitar" onClick={() => onChange(note.id, { items: note.items.filter((x) => x.id !== i.id) })}
              className="grid min-h-[44px] min-w-[44px] place-items-center rounded-full text-mute"
            >
              <Icon name="close" size={14} />
            </button>
          </li>
        ))}
      </ul>
      {(note.body || note.items.length === 0) && (
        <textarea
          aria-label="Nota" value={note.body} rows={2} placeholder="Escribe una nota…"
          onChange={(e) => onChange(note.id, { body: e.target.value })}
          className="mt-1 w-full resize-none rounded-xl bg-fg/[0.04] px-3 py-2 text-body outline-none"
        />
      )}
    </div>
  );
}
