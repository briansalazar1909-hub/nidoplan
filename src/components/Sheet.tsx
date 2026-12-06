"use client";

import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { useEffect, useId, type ReactNode } from "react";
import { Icon } from "./Icon";

/** Bottom sheet de vidrio oscuro: arrastrar hacia abajo o tocar el fondo para cerrar. */
export function Sheet({
  open, onClose, title, children,
}: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const controls = useDragControls();
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-50 flex items-end justify-center">
          <motion.div
            className="absolute inset-0 bg-[#290f0f]/40"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose}
          />
          <motion.div
            role="dialog" aria-modal="true" aria-labelledby={titleId}
            drag="y" dragControls={controls} dragListener={false}
            dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0, bottom: 0.6 }}
            onDragEnd={(_, i) => (i.offset.y > 110 || i.velocity.y > 600) && onClose()}
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 420, damping: 40 }}
            className="relative flex max-h-[88dvh] w-full max-w-md flex-col rounded-t-[28px] border border-b-0 border-fg/10 bg-[#faf7f0]/95 shadow-[0_-12px_40px_rgba(41,15,15,0.16)] backdrop-blur-xl"
          >
            <div className="flex cursor-grab touch-none justify-center pb-1 pt-3" onPointerDown={(e) => controls.start(e)}>
              <span className="h-1 w-10 rounded-full bg-fg/20" />
            </div>
            <div className="flex items-center justify-between px-5 pb-2">
              <h2 id={titleId} className="text-screen">{title}</h2>
              <button
                onClick={onClose} aria-label="Cerrar"
                className="grid min-h-tap min-w-tap place-items-center rounded-full text-mute"
              >
                <Icon name="close" size={18} />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pb-[calc(var(--safe-bottom)+1.25rem)] text-body">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
