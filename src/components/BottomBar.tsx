"use client";

import { motion } from "framer-motion";
import { Icon, type IconName } from "./Icon";

export type Tab = "inicio" | "calendario" | "notas";
const TABS: { key: Tab; label: string; icon: IconName }[] = [
  { key: "inicio", label: "Inicio", icon: "home" },
  { key: "calendario", label: "Calendario", icon: "calendar" },
  { key: "notas", label: "Notas", icon: "note" },
];

/** Cápsula flotante de 4 columnas iguales: Inicio, Calendario, Notas y «+». */
export function BottomBar({
  tab, onTab, onAdd,
}: { tab: Tab; onTab: (t: Tab) => void; onAdd: () => void }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 px-4 pb-[calc(var(--safe-bottom)+0.75rem)]">
      <nav
        aria-label="Principal"
        className="pointer-events-auto mx-auto grid h-[60px] max-w-[360px] grid-cols-4 items-center rounded-full border border-fg/[0.08] bg-white/90 shadow-[0_10px_30px_rgba(41,15,15,0.07)] backdrop-blur-xl"
      >
        {TABS.map((t) => {
          const on = tab === t.key;
          return (
            <button
              key={t.key} onClick={() => onTab(t.key)} aria-current={on ? "page" : undefined}
              className="relative flex h-[60px] flex-col items-center justify-center gap-[3px]"
            >
              <Icon name={t.icon} size={21} stroke={1.8} className={on ? "text-fg" : "text-mute"} />
              <span className={`text-[10px] leading-none ${on ? "font-semibold text-fg" : "font-medium text-mute"}`}>{t.label}</span>
              {on && (
                <motion.span
                  layoutId="tab-dot" aria-hidden
                  className="absolute bottom-[5px] h-1 w-1 rounded-full bg-[#8B7BE8]"
                  transition={{ type: "spring", stiffness: 500, damping: 34 }}
                />
              )}
            </button>
          );
        })}
        <div className="flex h-[60px] items-center justify-center">
          <motion.button
            whileTap={{ scale: 0.9 }} onClick={onAdd} aria-label="Crear compromiso"
            className="grid h-[42px] w-[42px] place-items-center rounded-full bg-[#290F0F] text-white"
          >
            <Icon name="plus" size={21} stroke={2.2} />
          </motion.button>
        </div>
      </nav>
    </div>
  );
}
