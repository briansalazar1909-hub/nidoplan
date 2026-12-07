"use client";

import { useState } from "react";
import { dateKey, fromKey } from "@/lib/dates";
import { CATEGORY_LABEL, PRIORITY_COLOR, PRIORITY_LABEL } from "@/lib/select";
import { useNido } from "@/lib/store";
import type { Category, FamilyEvent, Priority } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Sheet } from "./Sheet";

/** Crear un evento, o editarlo si llega `eventId`. */
export function CreateEventSheet({ open, onClose, eventId }: { open: boolean; onClose: () => void; eventId?: string | null }) {
  const event = useNido((s) => s.events.find((e) => e.id === eventId));
  return (
    <Sheet open={open || !!event} onClose={onClose} title={event ? "Editar evento" : "Nuevo evento"}>
      <EventForm key={event?.id ?? "new"} event={event} onClose={onClose} />
    </Sheet>
  );
}

function EventForm({ event, onClose }: { event?: FamilyEvent; onClose: () => void }) {
  const members = useNido((s) => s.members);
  const selectedDate = useNido((s) => s.selectedDate);
  const currentId = useNido((s) => s.currentId);
  const addEvent = useNido((s) => s.addEvent);
  const updateEvent = useNido((s) => s.updateEvent);
  const start = event ? new Date(event.starts_at) : null;

  const [title, setTitle] = useState(event?.title ?? "");
  const [day, setDay] = useState(start ? dateKey(start) : selectedDate);
  const [time, setTime] = useState(start ? start.toTimeString().slice(0, 5) : "17:00");
  const [all, setAll] = useState(event?.assign_all ?? false);
  const [picked, setPicked] = useState<string[]>(event?.assignees ?? [currentId]);
  const [category, setCategory] = useState<Category>(event?.category ?? "home");
  const [priority, setPriority] = useState<Priority>(event?.priority ?? "normal");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Escribe un título.");
    const [h, m] = time.split(":").map(Number);
    const d = fromKey(day);
    d.setHours(h || 0, m || 0, 0, 0);
    const data = {
      title: title.trim(), starts_at: d.toISOString(), category, priority,
      assign_all: all, // sin selección, queda su creador
      assignees: all ? [] : picked.length ? picked : [event?.created_by ?? currentId],
    };
    if (event) updateEvent(event.id, data);
    else addEvent(data);
    onClose();
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="ev-title" className="label">Título</label>
            <input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="Ej. Cita con el dentista" />
          </div>
          <div>
            <label htmlFor="ev-date" className="label">Fecha</label>
            <input id="ev-date" type="date" value={day} onChange={(e) => setDay(e.target.value || selectedDate)} className="field" />
          </div>
          <div>
            <label htmlFor="ev-time" className="label">Hora</label>
            <input id="ev-time" type="time" value={time} onChange={(e) => setTime(e.target.value || "17:00")} className="field" />
          </div>

          <fieldset>
            <legend className="label">Involucrados (pueden editar y comentar)</legend>
            <div className="flex flex-wrap gap-2">
              <Pill on={all} onClick={() => setAll(true)}>Todos</Pill>
              {members.map((m) => (
                <Pill key={m.id} on={!all && picked.includes(m.id)} onClick={() => { setAll(false); toggle(m.id); }}>
                  <Avatar member={m} size={22} /> {m.nickname ?? m.name}
                </Pill>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label">Categoría</legend>
            <div className="flex flex-wrap gap-2">
              {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
                <Pill key={c} on={category === c} onClick={() => setCategory(c)}>{CATEGORY_LABEL[c]}</Pill>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="label">Prioridad</legend>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(PRIORITY_LABEL) as Priority[]).map((p) => (
                <button
                  key={p} type="button" aria-pressed={priority === p} onClick={() => setPriority(p)}
                  className={`flex min-h-tap items-center justify-center gap-2 rounded-2xl border text-body font-semibold ${
                    priority === p ? "border-star bg-star/15 text-star" : "border-fg/10 bg-fg/[0.04] text-fg"
                  }`}
                >
                  <i className="h-2 w-2 rounded-full" style={{ background: PRIORITY_COLOR[p] }} />
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>
          </fieldset>

          {error && <p role="alert" className="text-body font-semibold text-error">{error}</p>}
          <button className="min-h-[48px] w-full rounded-full bg-fg text-card text-page">
            {event ? "Guardar cambios" : "Crear evento"}
          </button>
        </form>
  );
}

function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button" aria-pressed={on} onClick={onClick}
      className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-full border px-3.5 text-body font-semibold ${
        on ? "border-star bg-star/15 text-star" : "border-fg/10 bg-fg/[0.04] text-fg"
      }`}
    >
      {children}
    </button>
  );
}
