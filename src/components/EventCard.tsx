"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { motion } from "framer-motion";
import { useRef, useState } from "react";
import { useNotes } from "@/lib/notes";
import { CATEGORY_LABEL } from "@/lib/select";
import { useNido } from "@/lib/store";
import type { FamilyEvent } from "@/lib/types";
import { Avatar, TribuAvatar } from "./Avatar";
import { Icon } from "./Icon";

gsap.registerPlugin(useGSAP);

const BURST = ["var(--color-coral)", "var(--color-violet)", "var(--color-teal)", "var(--color-rose)", "var(--color-fg)"];
const TINT = { urgent: "bg-tint-urgent", important: "bg-tint-important", normal: "bg-tint-normal" } as const;

function Burst({ id }: { id: number }) {
  if (!id) return null;
  return (
    <span key={id} className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 10 }, (_, i) => {
        const a = (i / 10) * Math.PI * 2;
        return (
          <motion.i
            key={i} className="absolute left-1/2 top-1/2 -ml-[3px] -mt-[3px] h-1.5 w-1.5 rounded-full" style={{ background: BURST[i % BURST.length] }}
            initial={{ x: 0, y: 0, scale: 0.3, opacity: 1 }}
            animate={{ x: Math.cos(a) * 30, y: Math.sin(a) * 30, scale: [0.3, 1.2, 0.5], opacity: [1, 1, 0] }}
            transition={{ duration: 0.65, ease: "easeOut" }}
          />
        );
      })}
    </span>
  );
}

/** Lista con entrada escalonada GSAP (stagger 0.045, y 12→0). */
export function EventList({
  events, onOpen, empty,
}: { events: FamilyEvent[]; onOpen: (id: string) => void; empty: string }) {
  const root = useRef<HTMLDivElement>(null);
  const key = events.map((e) => e.id).join();

  useGSAP(
    () => {
      gsap.fromTo(".ev-card", { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.045, ease: "power3.out", clearProps: "opacity,transform" });
    },
    { scope: root, dependencies: [key] },
  );

  return (
    <div ref={root} className="space-y-[10px]">
      {events.length === 0 ? (
        <p className="glass p-6 text-center text-body text-mute">{empty}</p>
      ) : (
        events.map((e) => <EventCard key={e.id} ev={e} onOpen={onOpen} />)
      )}
    </div>
  );
}

/** Tarjeta tipo notificación: avatar del responsable, hora, título, actividad y botón de hecho. */
export function EventCard({ ev, onOpen }: { ev: FamilyEvent; onOpen: (id: string) => void }) {
  const members = useNido((s) => s.members);
  const count = useNido((s) => s.messages.filter((m) => m.event_id === ev.id).length);
  const currentId = useNido((s) => s.currentId);
  const complete = useNido((s) => s.complete);
  const approve = useNido((s) => s.approve);
  const noteCount = useNotes((s) => s.notes.filter((n) => n.eventId === ev.id).length);
  const [burst, setBurst] = useState(0);

  const me = members.find((m) => m.id === currentId)!;
  const owner = ev.assign_all ? null : members.find((m) => m.id === ev.assignees[0]);
  const mine = ev.assign_all || ev.assignees.includes(me.id);
  const done = ev.status === "approved";
  const time = new Date(ev.starts_at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });

  const canComplete = ev.status === "pending" && mine;
  const canApprove = ev.status === "completed" && me.role === "admin";
  const interactive = canComplete || canApprove;
  const label = canComplete ? "Marcar como hecho" : canApprove ? "Confirmar" : done ? "Completado" : ev.status === "completed" ? "En revisión" : "Solo los asignados";

  function check() {
    if (canComplete) complete(ev.id);
    else if (canApprove) approve(ev.id);
    else return;
    setBurst((b) => b + 1);
  }

  return (
    <article
      className={`ev-card flex min-h-[72px] items-center gap-3 rounded-[18px] px-3 py-2 shadow-[0_8px_24px_rgba(41,15,15,0.04)] ${
        done ? "border border-line bg-white/90 text-fg" : `border border-fg/10 ${TINT[ev.priority]} text-fg`
      }`}
    >
      <button
        onClick={() => onOpen(ev.id)}
        aria-label={`${ev.title}, ${time}. Abrir detalle y chat`}
        className="flex min-h-[48px] min-w-0 flex-1 items-center gap-3 text-left"
      >
        {owner ? <Avatar member={owner} size={40} /> : <TribuAvatar size={40} />}
        <span className="min-w-0">
          <span className={`block truncate text-card ${done ? "line-through opacity-60" : ""}`}>
            <b className={`mr-1.5 rounded-md px-1.5 py-0.5 tabular-nums ${done ? "bg-fg/[0.07]" : "bg-white/60"}`}>{time}</b>
            {ev.title}
          </span>
          <span className={`mt-0.5 flex items-center gap-1.5 truncate text-meta ${done ? "text-mute" : "text-ink2"}`}>
            <span className="truncate">{CATEGORY_LABEL[ev.category]}{ev.status === "completed" ? " · En revisión" : ""}</span>
            {count > 0 && <span className="inline-flex shrink-0 items-center gap-1"><Icon name="chat" size={12} /> {count} {count === 1 ? "mensaje" : "mensajes"}</span>}
            {noteCount > 0 && <span className="inline-flex shrink-0 items-center gap-1"><Icon name="note" size={12} /> Nota adjunta</span>}
          </span>
        </span>
      </button>

      <span className="relative shrink-0">
        <Burst id={burst} />
        <motion.button
          whileTap={interactive ? { scale: 0.88 } : undefined} onClick={check} disabled={!interactive && !done}
          aria-label={label} aria-pressed={done || ev.status === "completed"}
          className={`relative grid h-9 w-9 place-items-center rounded-full before:absolute before:-inset-1 before:content-[''] ${
            done ? "bg-success text-white" : ev.status === "completed" ? "bg-white text-fg ring-1 ring-fg/15" : "bg-white/60 text-fg ring-1 ring-fg/15"
          } ${!interactive && !done && ev.status === "pending" ? "opacity-50" : ""}`}
        >
          <Icon name="check" size={17} stroke={2.2} />
        </motion.button>
      </span>
    </article>
  );
}
