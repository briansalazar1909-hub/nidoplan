"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useState } from "react";
import { useNido } from "@/lib/store";
import { errText, exitFamily, removeMember } from "@/lib/sync";
import { Avatar } from "./Avatar";
import { Icon, type IconName } from "./Icon";

type Platform = "ios" | "android";

const STEPS: Record<Platform, { icon: IconName; title: string; hint: string }[]> = {
  ios: [
    { icon: "calendar", title: "Abre NidoPlan en Safari", hint: "Debe ser Safari, no otro navegador." },
    { icon: "share", title: "Toca Compartir", hint: "El cuadrado con la flecha, abajo en la barra." },
    { icon: "plus", title: "Añadir a pantalla de inicio", hint: "Desliza el menú hasta encontrarla y toca Añadir." },
    { icon: "heart", title: "Abre la app desde el icono", hint: "Acepta las notificaciones: en iPhone solo funcionan así (iOS 16.4+)." },
  ],
  android: [
    { icon: "calendar", title: "Abre NidoPlan en Chrome", hint: "Entra con el enlace de invitación." },
    { icon: "chevrons", title: "Toca el menú ⋮", hint: "Arriba a la derecha del navegador." },
    { icon: "plus", title: "Instalar app", hint: "Confirma con Instalar. Aparece en tu pantalla de inicio." },
    { icon: "heart", title: "Abre la app y acepta avisos", hint: "Así recibirás recordatorios de eventos." },
  ],
};

const EXITS = {
  leave_family: {
    label: "Salir de esta familia / Eliminar mi perfil",
    warn: "Se borran tu perfil, tus notas y tus mensajes. Si nadie más tiene cuenta, se borra toda la familia.",
  },
  delete_family: {
    label: "Eliminar grupo familiar",
    warn: "Se borra la familia para todos: perfiles, eventos, mensajes y notas. No se puede deshacer.",
  },
} as const;

/** Acciones destructivas con confirmación en línea. */
function ExitZone({ isAdmin }: { isAdmin: boolean }) {
  const mode = useNido((s) => s.mode);
  const [asking, setAsking] = useState<keyof typeof EXITS | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm(action: keyof typeof EXITS) {
    setBusy(true);
    setError("");
    try {
      await exitFamily(action);
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  }

  const actions = isAdmin ? (["leave_family", "delete_family"] as const) : (["leave_family"] as const);
  return (
    <div className="space-y-2 border-t border-line pt-4">
      {actions.map((a) =>
        asking === a ? (
          <div key={a} role="alertdialog" aria-label={EXITS[a].label} className="glass p-3">
            <p className="text-body">
              {mode === "local" ? "Se borran todos los datos de NidoPlan en este dispositivo." : EXITS[a].warn}
            </p>
            <div className="mt-2 flex gap-2">
              <button disabled={busy} onClick={() => confirm(a)} className="min-h-tap flex-1 rounded-full bg-error text-body font-semibold text-white disabled:opacity-60">
                {busy ? "Un momento…" : "Sí, eliminar"}
              </button>
              <button disabled={busy} onClick={() => setAsking(null)} className="min-h-tap flex-1 rounded-full bg-fg/[0.07] text-body font-semibold">
                Cancelar
              </button>
            </div>
          </div>
        ) : (
          <button key={a} onClick={() => { setAsking(a); setError(""); }} className="min-h-tap w-full rounded-full border border-error/30 px-4 text-body font-semibold text-error">
            {EXITS[a].label}
          </button>
        ),
      )}
      {error && <p role="alert" className="text-meta font-semibold text-error">{error}</p>}
    </div>
  );
}

/** Admin: botón de expulsar con confirmación en línea (ocupa una fila propia). */
function RemoveMember({ id, name }: { id: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await removeMember(id);
    } catch (e) {
      setError(errText(e));
      setBusy(false);
    }
  }

  if (!asking)
    return (
      <button onClick={() => setAsking(true)} aria-label={`Eliminar a ${name}`} className="grid min-h-tap min-w-tap place-items-center rounded-full text-error">
        <Icon name="close" size={17} />
      </button>
    );
  return (
    <div role="alertdialog" aria-label={`Eliminar a ${name}`} className="w-full">
      <p className="text-body font-semibold">¿Eliminar a {name} del grupo familiar?</p>
      <p className="text-meta text-mute">Se borran también sus notas y mensajes.</p>
      <div className="mt-2 flex gap-2">
        <button disabled={busy} onClick={confirm} className="min-h-tap flex-1 rounded-full bg-error text-body font-semibold text-white disabled:opacity-60">
          {busy ? "Un momento…" : "Eliminar"}
        </button>
        <button disabled={busy} onClick={() => setAsking(false)} className="min-h-tap flex-1 rounded-full bg-fg/[0.07] text-body font-semibold">
          Cancelar
        </button>
      </div>
      {error && <p role="alert" className="mt-1 text-meta font-semibold text-error">{error}</p>}
    </div>
  );
}

export function TribePanel({ onProfile }: { onProfile: (t: "new" | string) => void }) {
  const family = useNido((s) => s.family);
  const members = useNido((s) => s.members);
  const currentId = useNido((s) => s.currentId);
  const setCurrent = useNido((s) => s.setCurrent);
  const mode = useNido((s) => s.mode);
  const isAdmin = members.find((m) => m.id === currentId)?.role === "admin";
  // La app se renderiza solo en cliente (page.tsx, ssr: false): window existe.
  const [platform, setPlatform] = useState<Platform>(() =>
    /android/i.test(navigator.userAgent) ? "android" : "ios",
  );
  const [guide, setGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const link = `${window.location.origin}/?join=${family.invite_code}`;
  const text = `Únete a ${family.name} en NidoPlan: ${link}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* portapapeles no disponible */
    }
  }

  return (
    <div className="space-y-5">
      {/* Invitación */}
      <div className="glass p-4">
        <h3 className="text-card">Invita a tu tribu</h3>
        <p className="text-body font-medium">Código <b className="tracking-widest">{family.invite_code}</b></p>
        <p className="mt-2 break-all rounded-xl bg-fg/[0.05] px-3 py-2 text-body font-medium">{link}</p>
        <div className="mt-3 grid grid-cols-[1fr_auto] gap-2">
          <a
            href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
            className="flex min-h-tap items-center justify-center gap-2 rounded-full bg-fg text-body font-semibold text-page"
          >
            <Icon name="share" size={16} /> Compartir por WhatsApp
          </a>
          <button
            onClick={copy} aria-label="Copiar enlace"
            className="flex min-h-tap items-center gap-1.5 rounded-full bg-fg/[0.06] px-4 text-body font-semibold"
          >
            <Icon name={copied ? "check" : "copy"} size={16} /> {copied ? "Copiado" : "Copiar"}
          </button>
        </div>
      </div>

      {/* Guía plegable */}
      <div className="glass overflow-hidden">
        <button
          onClick={() => setGuide((g) => !g)} aria-expanded={guide}
          className="flex min-h-tap w-full items-center justify-between px-4 text-left"
        >
          <span>
            <span className="block text-card">Instalar en iPhone / Android</span>
            <span className="block text-meta text-mute">Requisito para notificaciones en iPhone</span>
          </span>
          <Icon name="down" size={16} className={`text-mute transition-transform ${guide ? "rotate-180" : ""}`} />
        </button>
        <AnimatePresence initial={false}>
          {guide && (
            <motion.div
              initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.22 }} className="overflow-hidden"
            >
              <div className="px-4 pb-4">
                <div role="tablist" aria-label="Plataforma" className="grid grid-cols-2 gap-1 rounded-full bg-fg/[0.06] p-1">
                  {(["ios", "android"] as const).map((p) => (
                    <button
                      key={p} role="tab" aria-selected={platform === p} onClick={() => setPlatform(p)}
                      className={`min-h-[44px] rounded-full text-body font-semibold ${platform === p ? "bg-fg text-white" : "text-mute"}`}
                    >
                      {p === "ios" ? "iPhone" : "Android"}
                    </button>
                  ))}
                </div>
                <ol className="mt-3 space-y-2">
                  {STEPS[platform].map((s, i) => (
                    <li key={s.title} className="flex items-center gap-3 rounded-2xl bg-fg/[0.05] p-3">
                      <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-[14px] bg-fg/[0.07]">
                        <Icon name={s.icon} size={20} stroke={1.7} />
                        <b className="absolute -left-1.5 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-fg text-meta text-white">{i + 1}</b>
                      </span>
                      <div>
                        <p className="text-body font-semibold">{s.title}</p>
                        <p className="text-meta text-mute">{s.hint}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Miembros y perfiles */}
      <div>
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-card">Perfiles</h3>
          <button
            onClick={() => onProfile("new")}
            className="inline-flex min-h-tap items-center gap-1.5 rounded-full bg-fg px-4 text-body font-semibold text-white"
          >
            <Icon name="plus" size={14} /> Agregar
          </button>
        </div>
        <ul className="space-y-2">
          {members.map((m) => (
            <li key={m.id} className="glass flex flex-wrap items-center gap-3 p-3">
              <Avatar member={m} size={44} ring={m.id === currentId} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-card">
                  {m.name}{m.nickname && <span className="font-normal text-mute"> · {m.nickname}</span>}
                </p>
                <p className="text-meta capitalize text-mute">
                  {m.relationship}{m.age != null && ` · ${m.age} años`}{m.role === "admin" && " · admin"}
                </p>
              </div>
              {mode === "local" && m.id !== currentId && (
                <button
                  onClick={() => setCurrent(m.id)}
                  className="min-h-tap rounded-full bg-fg/[0.07] px-3 text-meta font-semibold"
                >
                  Usar como
                </button>
              )}
              <button
                onClick={() => onProfile(m.id)} aria-label={`Editar ${m.name}`}
                className="grid min-h-tap min-w-tap place-items-center rounded-full text-mute"
              >
                <Icon name="edit" size={17} />
              </button>
              {isAdmin && m.id !== currentId && <RemoveMember id={m.id} name={m.name} />}
            </li>
          ))}
        </ul>
        {mode === "local" && <p className="mt-2 text-meta text-mute">Usando la app como {members.find((m) => m.id === currentId)?.name}.</p>}
      </div>

      <ExitZone isAdmin={isAdmin} />
    </div>
  );
}
