"use client";

import { motion } from "framer-motion";
import { radioKeys } from "@/lib/roving";
import { useNido } from "@/lib/store";
import { Avatar, TribuAvatar } from "./Avatar";

/** Selección rápida horizontal: Tribu + cada miembro con su mascota. */
export function FamilyStrip({ id = "family-ring" }: { id?: string }) {
  const members = useNido((s) => s.members);
  const filterId = useNido((s) => s.filterId);
  const setFilter = useNido((s) => s.setFilter);

  return (
    <div
      role="radiogroup" aria-label="Filtrar por familiar" onKeyDown={radioKeys}
      className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-1 pt-3 [scrollbar-width:none]"
    >
      <Item id={id} active={filterId === "all"} label="Tribu" onSelect={() => setFilter("all")}>
        <TribuAvatar size={44} />
      </Item>
      {members.map((m) => (
        <Item key={m.id} id={id} active={filterId === m.id} label={m.nickname ?? m.name} onSelect={() => setFilter(m.id)}>
          <Avatar member={m} size={44} />
        </Item>
      ))}
    </div>
  );
}

function Item({
  id, active, label, onSelect, children,
}: { id: string; active: boolean; label: string; onSelect: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      role="radio" aria-checked={active} tabIndex={active ? 0 : -1} onClick={onSelect} whileTap={{ scale: 0.92 }}
      className="flex min-w-[52px] shrink-0 flex-col items-center gap-1"
    >
      <span className="relative grid place-items-center p-[3px]">
        {active && (
          <motion.span
            layoutId={id} className="absolute inset-0 rounded-full ring-2 ring-fg"
            transition={{ type: "spring", stiffness: 500, damping: 36 }}
          />
        )}
        <motion.span
          animate={{ scale: active ? 1.08 : 1 }} transition={{ type: "spring", stiffness: 420, damping: 11 }}
          className="relative block"
        >
          {children}
        </motion.span>
      </span>
      <span className={`text-meta ${active ? "font-semibold text-fg" : "text-mute"}`}>{label}</span>
    </motion.button>
  );
}
