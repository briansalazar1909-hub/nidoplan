"use client";

import { useNido } from "@/lib/store";
import { Icon } from "./Icon";

/** Nombre de la familia · Hoy 6 dic + botón discreto de familia/invitación. */
export function Header({ onFamily }: { onFamily: () => void }) {
  const family = useNido((s) => s.family);
  const date = new Date().toLocaleDateString("es", { day: "numeric", month: "short" }).replace(".", "");

  return (
    <header className="flex items-center justify-between gap-3">
      <h1 className="min-w-0 text-[1.0625rem] font-bold leading-tight">
        {family.name}
        <span className="font-medium text-mute"> · Hoy {date}</span>
      </h1>
      <button
        onClick={onFamily} aria-label="Familia e invitación"
        className="glass grid min-h-tap min-w-tap shrink-0 place-items-center !rounded-full text-fg"
      >
        <Icon name="users" size={19} stroke={1.8} />
      </button>
    </header>
  );
}
