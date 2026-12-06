"use client";

import { AnimatePresence, motion } from "framer-motion";
import Image from "next/image";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useRef, useState } from "react";
import { petPeek } from "@/lib/mood";
import { useNido } from "@/lib/store";
import type { Pet } from "@/lib/types";
import { Icon } from "./Icon";

gsap.registerPlugin(useGSAP);

interface Note { id: string; pet: Pet; title: string; body: string }

/** Banner superior estilo Dynamic Island: la mascota del remitente se asoma al llegar un evento o mensaje. */
export function DynamicIsland() {
  const [note, setNote] = useState<Note | null>(null);
  const peek = useRef<HTMLSpanElement>(null);

  // La mascota entra deslizándose desde el borde superior con rebote suave
  useGSAP(
    () => {
      if (note) gsap.fromTo(peek.current, { y: -56, opacity: 0 }, { y: 0, opacity: 1, duration: 0.6, delay: 0.1, ease: "back.out(1.8)" });
    },
    { dependencies: [note?.id] },
  );

  useEffect(
    () =>
      useNido.subscribe((s, p) => {
        if (s.events.length > p.events.length) {
          const ev = s.events[s.events.length - 1];
          const from = s.members.find((m) => m.id === s.currentId);
          const to = ev.assign_all ? "Toda la familia" : s.members.filter((m) => ev.assignees.includes(m.id)).map((m) => m.nickname ?? m.name).join(", ");
          setNote({ id: ev.id, pet: from?.pet ?? "mochi", title: `${from?.nickname ?? "Alguien"} asignó un evento`, body: `${ev.title} · ${to}` });
        } else if (s.messages.length > p.messages.length) {
          const msg = s.messages[s.messages.length - 1];
          const from = s.members.find((m) => m.id === msg.author_id);
          const ev = s.events.find((e) => e.id === msg.event_id);
          setNote({ id: msg.id, pet: from?.pet ?? "mochi", title: `${from?.nickname ?? "Alguien"} comentó en «${ev?.title ?? "evento"}»`, body: msg.body });
        }
      }),
    [],
  );

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(null), 4200);
    return () => clearTimeout(t);
  }, [note]);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-4 pt-[calc(var(--safe-top)+8px)]">
      <AnimatePresence>
        {note && (
          <motion.div
            key={note.id} role="status" aria-live="polite" onClick={() => setNote(null)}
            initial={{ scale: 0.6, opacity: 0, y: -14 }} animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.6, opacity: 0, y: -14 }} style={{ transformOrigin: "50% 0%" }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="pointer-events-auto relative flex h-[68px] w-full max-w-[340px] cursor-pointer items-center gap-3 overflow-hidden rounded-[34px] border border-white/10 bg-black/90 pl-3 pr-1 text-left shadow-[0_14px_40px_rgba(0,0,0,0.6)] backdrop-blur-md"
          >
            <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl bg-white/10">
              <span ref={peek} className="absolute inset-x-0 bottom-1 flex justify-center">
                <Image src={petPeek(note.pet)} alt="" width={120} height={120} quality={80} sizes="64px" className="h-[44px] w-auto max-w-none" />
              </span>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-body font-semibold text-white">{note.title}</span>
              <span className="block truncate text-meta text-white/70">{note.body}</span>
            </span>
            <button
              type="button" aria-label="Cerrar aviso" onClick={(e) => { e.stopPropagation(); setNote(null); }}
              className="grid min-h-[44px] min-w-[44px] shrink-0 place-items-center rounded-full text-white/80"
            >
              <Icon name="close" size={16} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
