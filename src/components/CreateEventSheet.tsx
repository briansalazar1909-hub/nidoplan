"use client";

import { useState } from "react";
import { fromKey } from "@/lib/dates";
import { CATEGORY_LABEL, PRIORITY_COLOR, PRIORITY_LABEL } from "@/lib/select";
import { useNido } from "@/lib/store";
import type { Category, Priority } from "@/lib/types";
import { Avatar } from "./Avatar";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

export function CreateEventSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const members = useNido((s) => s.members);
  const currentId = useNido((s) => s.currentId);
  const selectedDate = useNido((s) => s.selectedDate);
  const addEvent = useNido((s) => s.addEvent);
  const isAdmin = members.find((m) => m.id === currentId)?.role === "admin";

  const [title, setTitle] = useState("");
  const [time, setTime] = useState("17:00");
  const [all, setAll] = useState(true);
  const [picked, setPicked] = useState<string[]>([]);
  const [category, setCategory] = useState<Category>("home");
  const [priority, setPriority] = useState<Priority>("normal");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Escribe un título.");
    if (!all && picked.length === 0) return setError("Elige a quién se asigna.");
    const [h, m] = time.split(":").map(Number);
    const d = fromKey(selectedDate);
    d.setHours(h || 0, m || 0, 0, 0);
    addEvent({
      title: title.trim(), starts_at: d.toISOString(), category, priority,
      assign_all: all, assignees: all ? [] : picked,
    });
    setTitle(""); setAll(true); setPicked([]); setCategory("home"); setPriority("normal"); setError("");
    onClose();
  }

  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <Sheet open={open} onClose={onClose} title="Nuevo evento">
      {!isAdmin ? (
        <p className="flex items-center gap-2 rounded-2xl bg-fg/[0.05] p-4 text-body text-mute">
          <Icon name="lock" size={16} /> Solo los admins pueden crear eventos.
        </p>
      ) : (
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div>
            <label htmlFor="ev-title" className="label">Título</label>
            <input id="ev-title" value={title} onChange={(e) => setTitle(e.target.value)} className="field" placeholder="Ej. Cita con el dentista" />
          </div>
          <div>
            <label htmlFor="ev-time" className="label">
              Hora · {fromKey(selectedDate).toLocaleDateString("es", { day: "numeric", month: "short" })}
            </label>
            <input id="ev-time" type="time" value={time} onChange={(e) => setTime(e.target.value || "17:00")} className="field" />
          </div>

          <fieldset>
            <legend className="label">Asignar a</legend>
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
            Crear evento
          </button>
        </form>
      )}
    </Sheet>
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
