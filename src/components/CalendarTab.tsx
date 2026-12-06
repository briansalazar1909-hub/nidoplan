"use client";

import { useMemo, useState } from "react";
import { dateKey, dayTitle, fromKey, monthGrid, WEEKDAYS } from "@/lib/dates";
import { CATEGORY_LABEL, filterEvents, PRIORITY_COLOR, PRIORITY_RANK } from "@/lib/select";
import { useNido } from "@/lib/store";
import { EventList } from "./EventCard";
import { FamilyStrip } from "./FamilyStrip";
import { Icon } from "./Icon";

/** Tab Calendario: mes limpio (lunes a domingo) + tarjetas del día seleccionado. */
export function CalendarTab({ onOpen }: { onOpen: (id: string) => void }) {
  const events = useNido((s) => s.events);
  const filterId = useNido((s) => s.filterId);
  const selectedDate = useNido((s) => s.selectedDate);
  const setDate = useNido((s) => s.setDate);
  const sel = fromKey(selectedDate);
  const [view, setView] = useState({ y: sel.getFullYear(), m: sel.getMonth() });
  const todayKey = dateKey(new Date());

  const visible = useMemo(() => filterEvents(events, filterId), [events, filterId]);
  const byDay = useMemo(() => {
    const map = new Map<string, typeof visible>();
    for (const e of visible) {
      const k = dateKey(e.starts_at);
      map.set(k, [...(map.get(k) ?? []), e]);
    }
    return map;
  }, [visible]);

  const cells = monthGrid(view.y, view.m);
  const rows = cells.length / 7 - (cells.slice(35).every((d) => d.getMonth() !== view.m) ? 1 : 0);
  const grid = cells.slice(0, rows * 7);
  const monthName = new Date(view.y, view.m, 1).toLocaleDateString("es", { month: "long", year: "numeric" });

  const day = (byDay.get(selectedDate) ?? []).slice().sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const cats = day.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.category]: (acc[e.category] ?? 0) + 1 }), {});

  function move(delta: number) {
    const d = new Date(view.y, view.m + delta, 1);
    setView({ y: d.getFullYear(), m: d.getMonth() });
  }

  return (
    <section aria-label="Calendario">
      <h1 className="text-screen">Calendario</h1>
      <FamilyStrip id="family-ring-cal" />

      <div className="glass mt-3 p-3">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-block first-letter:uppercase">{monthName}</h2>
          <div className="flex">
            <button onClick={() => move(-1)} aria-label="Mes anterior" className="grid min-h-tap min-w-tap place-items-center rounded-full text-fg">
              <Icon name="left" size={18} />
            </button>
            <button onClick={() => move(1)} aria-label="Mes siguiente" className="grid min-h-tap min-w-tap place-items-center rounded-full text-fg">
              <Icon name="right" size={18} />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 text-center text-meta text-mute" aria-hidden>
          {WEEKDAYS.map((w) => <span key={w} className="py-1">{w}</span>)}
        </div>
        <div role="grid" aria-label={monthName}>
          {Array.from({ length: rows }, (_, w) => (
            <div key={w} role="row" className="grid grid-cols-7">
          {grid.slice(w * 7, w * 7 + 7).map((d) => {
            const k = dateKey(d);
            const inMonth = d.getMonth() === view.m;
            const on = k === selectedDate;
            const list = byDay.get(k) ?? [];
            const colors = [...new Set(list.slice().sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]).map((e) => PRIORITY_COLOR[e.priority]))].slice(0, 3);
            return (
              <button
                key={k} role="gridcell" aria-selected={on} aria-label={`${d.toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" })}, ${list.length} eventos`}
                onClick={() => setDate(k)}
                className="relative flex min-h-[48px] flex-col items-center justify-center gap-0.5"
              >
                <span
                  className={`grid h-9 w-9 place-items-center rounded-full text-card tabular-nums ${
                    on ? "bg-fg text-page" : k === todayKey ? "ring-1 ring-fg" : ""
                  } ${!on && !inMonth ? "text-faint" : ""}`}
                >
                  {d.getDate()}
                </span>
                <span className="flex h-1.5 gap-0.5" aria-hidden>
                  {colors.map((c) => <i key={c} className="h-1.5 w-1.5 rounded-full" style={{ background: c }} />)}
                </span>
              </button>
            );
          })}
            </div>
          ))}
        </div>
      </div>

      <div className="mt-5 flex items-baseline justify-between">
        <h2 className="text-block first-letter:uppercase">{dayTitle(selectedDate)}</h2>
        <span className="text-meta text-mute">{day.length} {day.length === 1 ? "compromiso" : "compromisos"}</span>
      </div>
      {day.length > 0 && (
        <p className="mt-1 text-meta text-mute">
          {Object.entries(cats).map(([c, n]) => `${CATEGORY_LABEL[c as keyof typeof CATEGORY_LABEL]} ${n}`).join(" · ")}
        </p>
      )}
      <div className="mt-3">
        <EventList events={day} onOpen={onOpen} empty="Día libre. Toca + para añadir un compromiso." />
      </div>
    </section>
  );
}
