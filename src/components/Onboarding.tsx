"use client";

import Image from "next/image";
import { useState } from "react";
import { PET_LIST, PET_NAME, petImg } from "@/lib/mood";
import { radioKeys } from "@/lib/roving";
import type { Pet } from "@/lib/types";
import { createFamily, errText, joinFamily } from "@/lib/sync";
import { useNido } from "@/lib/store";

/** Pantallas previas a la app con Supabase: cargando, error o crear/unirse a una familia. */
export function Gate() {
  const status = useNido((s) => s.status);
  const syncError = useNido((s) => s.syncError);
  const errorDetail = useNido((s) => s.errorDetail);

  if (status === "onboarding") return <Onboarding />;
  return (
    <main className="mx-auto grid min-h-dvh max-w-md place-items-center px-6 text-center">
      <div>
        <Image src={petImg("mochi", status === "error" ? "feliz" : "durmiendo")} alt="" width={160} height={160} priority className="mx-auto h-auto w-[140px]" />
        {status === "error" ? (
          <>
            <h1 className="mt-4 text-block">No pudimos conectar</h1>
            <p role="alert" className="mt-1 text-body text-mute">{syncError}</p>
            {errorDetail && <p className="mt-2 select-text break-words rounded-2xl bg-white/90 px-3 py-2 text-meta text-error">{errorDetail}</p>}
            <button onClick={() => window.location.reload()} className="mt-4 min-h-tap rounded-full bg-fg px-6 text-card text-page">Reintentar</button>
          </>
        ) : (
          <p role="status" className="mt-4 text-body text-mute">Cargando tu tribu…</p>
        )}
      </div>
    </main>
  );
}

function Onboarding() {
  const code = typeof window === "undefined" ? "" : new URLSearchParams(window.location.search).get("join") ?? "";
  const [mode, setMode] = useState<"create" | "join">(code ? "join" : "create");
  const [fam, setFam] = useState("");
  const [join, setJoin] = useState(code);
  const [name, setName] = useState("");
  const [rel, setRel] = useState("");
  const [pet, setPet] = useState<Pet>("mochi");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return setError("Escribe tu nombre.");
    if (mode === "create" ? !fam.trim() : !join.trim()) return setError(mode === "create" ? "Ponle nombre a tu familia." : "Escribe el código de invitación.");
    setBusy(true);
    setError("");
    try {
      if (mode === "create") await createFamily(fam.trim(), name.trim(), rel.trim() || "familiar", pet);
      else await joinFamily(join.trim(), name.trim(), rel.trim() || "familiar", pet);
    } catch (err) {
      setError(errText(err));
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto min-h-dvh max-w-md px-5 pb-10 pt-[calc(var(--safe-top)+2rem)]">
      <Image src={petImg("mochi", "feliz")} alt="" width={160} height={160} priority className="mx-auto h-auto w-[120px]" />
      <h1 className="mt-3 text-center text-screen">Bienvenido a NidoPlan</h1>
      <p className="mt-1 text-center text-body text-mute">Crea tu familia o únete con un código.</p>

      <div role="radiogroup" aria-label="Opción" className="mt-5 grid grid-cols-2 gap-1 rounded-full border border-line bg-white/70 p-1">
        {([["create", "Crear familia"], ["join", "Tengo un código"]] as const).map(([k, l]) => (
          <button key={k} type="button" role="radio" aria-checked={mode === k} onClick={() => setMode(k)}
            className={`min-h-[44px] rounded-full text-body font-semibold ${mode === k ? "bg-fg text-page" : "text-fg"}`}>
            {l}
          </button>
        ))}
      </div>

      <form onSubmit={submit} className="mt-4 space-y-4" noValidate>
        {mode === "create" ? (
          <div>
            <label htmlFor="o-fam" className="label">Nombre de la familia</label>
            <input id="o-fam" value={fam} onChange={(e) => setFam(e.target.value)} className="field" placeholder="Ej. Familia Pérez" autoComplete="off" />
          </div>
        ) : (
          <div>
            <label htmlFor="o-code" className="label">Código de invitación</label>
            <input id="o-code" value={join} onChange={(e) => setJoin(e.target.value.toUpperCase())} className="field tracking-widest" autoComplete="off" />
          </div>
        )}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="o-name" className="label">Tu nombre</label>
            <input id="o-name" value={name} onChange={(e) => setName(e.target.value)} className="field" autoComplete="given-name" />
          </div>
          <div>
            <label htmlFor="o-rel" className="label">Parentesco (opcional)</label>
            <input id="o-rel" value={rel} onChange={(e) => setRel(e.target.value)} className="field" placeholder="mamá, papá…" autoComplete="off" />
          </div>
        </div>
        <div>
          <span id="o-pet" className="label">Tu mascota</span>
          <div role="radiogroup" aria-labelledby="o-pet" onKeyDown={radioKeys} className="grid grid-cols-4 gap-2">
            {PET_LIST.map((p) => (
              <button
                key={p} type="button" role="radio" aria-checked={pet === p} tabIndex={pet === p ? 0 : -1} onClick={() => setPet(p)}
                className={`flex min-h-[72px] flex-col items-center justify-center gap-0.5 rounded-2xl border text-meta font-semibold ${pet === p ? "border-fg bg-white ring-1 ring-fg" : "border-line bg-white/70"}`}
              >
                <Image src={petImg(p, "feliz")} alt="" width={64} height={64} className="h-10 w-10 object-contain" />
                {PET_NAME[p]}
              </button>
            ))}
          </div>
        </div>
        {error && <p role="alert" className="text-body font-semibold text-error">{error}</p>}
        <button disabled={busy} className="min-h-[48px] w-full rounded-full bg-fg text-card text-page disabled:opacity-60">
          {busy ? "Un momento…" : mode === "create" ? "Crear familia" : "Unirme"}
        </button>
      </form>
    </main>
  );
}
