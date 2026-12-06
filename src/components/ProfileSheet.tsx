"use client";

import Image from "next/image";
import { useState } from "react";
import { PET_FACE, PET_LIST, PET_NAME, PET_TINT, petImg } from "@/lib/mood";
import { useNido } from "@/lib/store";
import type { Pet } from "@/lib/types";
import { Icon } from "./Icon";
import { Sheet } from "./Sheet";

/** target: false = cerrado · "new" = crear · Member.id = editar. */
export function ProfileSheet({ target, onClose }: { target: false | "new" | string; onClose: () => void }) {
  const members = useNido((s) => s.members);
  const currentId = useNido((s) => s.currentId);
  const saveMember = useNido((s) => s.saveMember);
  const editing = target && target !== "new" ? members.find((m) => m.id === target) : undefined;
  const isAdmin = members.find((m) => m.id === currentId)?.role === "admin";

  return (
    <Sheet open={!!target} onClose={onClose} title={editing ? "Editar perfil" : "Nuevo perfil"}>
      {!isAdmin ? (
        <p className="flex items-center gap-2 rounded-2xl bg-fg/[0.05] p-4 text-body text-mute">
          <Icon name="lock" size={16} /> Solo los admins pueden editar perfiles.
        </p>
      ) : (
        <Form key={String(target)} initial={editing} onSave={(v) => { saveMember(v, editing?.id); onClose(); }} />
      )}
    </Sheet>
  );
}

function Form({
  initial, onSave,
}: {
  initial?: { name: string; nickname?: string; age?: number; relationship: string; pet?: Pet };
  onSave: (v: { name: string; nickname?: string; age?: number; relationship: string; pet: Pet }) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [nickname, setNickname] = useState(initial?.nickname ?? "");
  const [age, setAge] = useState(initial?.age?.toString() ?? "");
  const [rel, setRel] = useState(initial?.relationship ?? "");
  const [pet, setPet] = useState<Pet>(initial?.pet ?? "mochi");
  const [error, setError] = useState("");

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim() || !rel.trim()) return setError("Nombre y parentesco son obligatorios.");
    const n = age === "" ? undefined : Number(age);
    if (n !== undefined && (Number.isNaN(n) || n < 0 || n > 120)) return setError("Edad no válida.");
    onSave({ name: name.trim(), nickname: nickname.trim() || undefined, age: n, relationship: rel.trim(), pet });
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <fieldset>
        <legend className="label">Mascota</legend>
        <div className="grid grid-cols-4 gap-2" role="radiogroup">
          {PET_LIST.map((p) => (
            <button
              key={p} type="button" role="radio" aria-checked={pet === p} onClick={() => setPet(p)}
              className={`flex min-h-tap flex-col items-center gap-1 rounded-2xl border p-1.5 ${
                pet === p ? "border-violet bg-violet/10" : "border-line bg-surface"
              }`}
            >
              <span className="relative block h-16 w-16 overflow-hidden rounded-xl" style={{ background: PET_TINT[p] }}><Image src={petImg(p)} alt="" fill quality={75} sizes="64px" className="scale-[1.3] object-cover" style={{ objectPosition: PET_FACE[p] }} /></span>
              <span className="text-meta font-semibold">{PET_NAME[p]}</span>
            </button>
          ))}
        </div>
      </fieldset>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="p-name" className="label">Nombre</label>
          <input id="p-name" value={name} onChange={(e) => setName(e.target.value)} className="field" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="p-nick" className="label">Apodo</label>
          <input id="p-nick" value={nickname} onChange={(e) => setNickname(e.target.value)} className="field" autoComplete="off" />
        </div>
        <div>
          <label htmlFor="p-age" className="label">Edad</label>
          <input id="p-age" inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value.replace(/\D/g, ""))} className="field" />
        </div>
        <div>
          <label htmlFor="p-rel" className="label">Parentesco</label>
          <input id="p-rel" value={rel} onChange={(e) => setRel(e.target.value)} className="field" placeholder="hijo, mamá…" autoComplete="off" />
        </div>
      </div>

      {error && <p role="alert" className="text-body font-semibold text-error">{error}</p>}
      <button className="min-h-[48px] w-full rounded-full bg-fg text-card text-page">Guardar</button>
    </form>
  );
}
