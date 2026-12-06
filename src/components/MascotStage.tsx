"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { dateKey } from "@/lib/dates";
import { PET_TINT, petImg, TRIBU_IMG, type Pose } from "@/lib/mood";
import { filterEvents } from "@/lib/select";
import { useNido } from "@/lib/store";
import type { Pet } from "@/lib/types";
import { Icon } from "./Icon";

gsap.registerPlugin(useGSAP);

/** Pose coherente con el día: ocupado → calendario; todo listo → celebra; despejado → descansa/feliz. */
const POSE: Record<Pet, Record<"busy" | "done" | "free", Pose>> = {
  mochi: { busy: "calendario", done: "celebrando", free: "durmiendo" },
  bunny: { busy: "calendario", done: "feliz", free: "feliz" },
  dango: { busy: "calendario", done: "celebrando", free: "feliz" },
  tofu: { busy: "calendario", done: "corazon", free: "feliz" },
};

// Loops de video ausentes (404): se recuerda para caer al PNG animado sin reintentar.
const NO_LOOP = new Set<string>();
const SPARKS = ["var(--color-rose)", "var(--color-violet)", "var(--color-sun)"];
const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

interface View {
  who: string;
  all: boolean;
  pet: Pet;
  src: string;
  loop: string;
  name: string;
  summary: string;
}

/** Tarjeta hero: mascota con física orgánica, sombra de contacto y transición entre miembros. */
export function MascotStage() {
  const members = useNido((s) => s.members);
  const events = useNido((s) => s.events);
  const currentId = useNido((s) => s.currentId);
  const filterId = useNido((s) => s.filterId);
  const root = useRef<HTMLElement>(null);
  const enter = useRef<HTMLDivElement>(null);
  const sway = useRef<HTMLDivElement>(null);
  const bob = useRef<HTMLDivElement>(null);
  const tap = useRef<HTMLButtonElement>(null);
  const shadow = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [videoOk, setVideoOk] = useState(false);

  const all = filterId === "all";
  const active = members.find((m) => m.id === (all ? currentId : filterId)) ?? members[0];
  const pet = active.pet ?? "mochi";

  const today = dateKey(new Date());
  const todays = filterEvents(events, filterId).filter((e) => dateKey(e.starts_at) === today);
  const pending = todays.filter((e) => e.status === "pending").sort((a, b) => a.starts_at.localeCompare(b.starts_at));
  const nowIso = new Date().toISOString();
  const next = pending.find((e) => e.starts_at >= nowIso) ?? pending[0];
  const time = next && new Date(next.starts_at).toLocaleTimeString("es", { hour: "2-digit", minute: "2-digit" });
  const state = todays.length === 0 ? "free" : pending.length === 0 ? "done" : "busy";
  const pose = POSE[pet][state];

  const target: View = {
    who: all ? "tribu" : active.id,
    all, pet,
    src: all ? TRIBU_IMG : petImg(pet, pose),
    loop: `/mascots/loops/${pet}-${pose}.mp4`,
    name: all ? "Toda la tribu" : active.nickname ?? active.name,
    summary:
      state === "free"
        ? "Día despejado en familia"
        : state === "done"
          ? "Todo listo por hoy"
          : `${todays.length} ${todays.length === 1 ? "evento" : "eventos"} para hoy · Próximo a las ${time}`,
  };

  // Lo que se ve: se queda en la mascota saliente hasta que termina su fade-out.
  const [shown, setShown] = useState<View>(target);
  const view = shown.who === target.who ? target : shown;

  useEffect(() => {
    if (shown.who === target.who) return;
    gsap.killTweensOf([enter.current, text.current]);
    gsap.to([enter.current, text.current], {
      ...(reduced() ? { opacity: 0, duration: 0.1 } : { opacity: 0, y: 10, scale: 0.9, duration: 0.2, ease: "power2.in" }),
      onComplete: () => setShown(target),
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.who]);

  // Entrada con rebote suave + respiración/balanceo anclados a la base + sombra inversa.
  // Con prefers-reduced-motion la mascota queda estática (solo un fade corto).
  useGSAP(
    () => {
      const tribu = view.all;
      const items = tribu ? [enter.current, shadow.current] : [enter.current];
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          items,
          { opacity: 0, y: 16, scale: 0.86 },
          { opacity: 1, y: 0, scale: 1, duration: 0.38, ease: "back.out(1.7)", stagger: tribu ? 0.12 : 0, overwrite: "auto" },
        );
        gsap.set([sway.current, bob.current], { transformOrigin: "50% 85%" });
        gsap.to(bob.current, { y: tribu ? -5 : -7, duration: tribu ? 3 : 2.4, ease: "sine.inOut", repeat: -1, yoyo: true });
        gsap.to(sway.current, { rotation: tribu ? 1 : 1.6, duration: tribu ? 4 : 3.1, ease: "sine.inOut", repeat: -1, yoyo: true });
        gsap.fromTo(
          shadow.current,
          { scaleX: 1, opacity: 0.85 },
          { scaleX: 0.86, opacity: 0.5, duration: tribu ? 3 : 2.4, ease: "sine.inOut", repeat: -1, yoyo: true },
        );
      });
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.fromTo(items, { opacity: 0 }, { opacity: 1, duration: 0.2, overwrite: "auto" });
        gsap.set(shadow.current, { opacity: 0.7 });
      });
      return () => mm.revert();
    },
    { scope: root, dependencies: [view.who] },
  );

  // Texto de estado: fade + slide sutil
  useGSAP(
    () => {
      gsap.fromTo(text.current, reduced() ? { opacity: 0 } : { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.25, ease: "power2.out", overwrite: "auto" });
    },
    { scope: root, dependencies: [view.who, view.summary] },
  );

  // Toque: anticipación → salto con inclinación → aterrizaje elástico + destellos
  function onTap() {
    if (reduced()) return;
    gsap.killTweensOf(tap.current);
    gsap.set(tap.current, { transformOrigin: "50% 100%" });
    gsap
      .timeline()
      .to(tap.current, { scaleY: 0.92, scaleX: 1.05, y: 4, duration: 0.11, ease: "power1.out" })
      .to(tap.current, { y: -16, rotation: -4, scaleY: 1.04, scaleX: 0.97, duration: 0.24, ease: "power2.out" })
      .to(tap.current, { y: 0, rotation: 0, scaleX: 1, scaleY: 1, duration: 0.45, ease: "elastic.out(1, 0.55)" });

    const sparks = root.current?.querySelectorAll(".spark") ?? [];
    sparks.forEach((el, i) => {
      gsap.fromTo(
        el,
        { x: (i - 1) * 62, y: 10 - i * 4, scale: 0.4, opacity: 0 },
        {
          keyframes: [
            { opacity: 1, scale: 1, duration: 0.2, ease: "power2.out" },
            { y: -78 - i * 10, x: (i - 1) * 74, opacity: 0, duration: 0.55, ease: "power1.in" },
          ],
          delay: 0.08 * i,
        },
      );
    });
  }

  const loopOn = !view.all && !NO_LOOP.has(view.loop);

  return (
    <section
      ref={root} aria-label={view.all ? "La tribu" : `Mascota de ${view.name}`}
      className="glass relative mt-3 flex flex-col items-center overflow-hidden px-4 pb-4 pt-5 text-center !rounded-[24px]"
    >
      <span
        aria-hidden className="absolute left-1/2 top-3 h-[210px] w-[250px] -translate-x-1/2 rounded-full opacity-60 blur-2xl"
        style={{ background: view.all ? "var(--color-sand)" : PET_TINT[view.pet] }}
      />
      <div className="relative">
        <div ref={enter}>
          <div ref={sway}>
            <div ref={bob}>
              <button ref={tap} type="button" onClick={onTap} aria-label="Animar mascota" className="relative block">
                {view.all ? (
                  <Image src={view.src} alt="" width={768} height={330} priority sizes="340px" className="h-auto w-[320px] max-w-full object-contain" />
                ) : (
                  <Image src={view.src} alt="" width={512} height={512} priority sizes="240px" className="h-[224px] w-auto max-w-[300px] object-contain" />
                )}
                {loopOn && (
                  <video
                    key={view.loop} src={view.loop} autoPlay loop muted playsInline preload="auto"
                    onCanPlay={() => setVideoOk(true)}
                    onError={() => { NO_LOOP.add(view.loop); setVideoOk((v) => !v); }}
                    className={`absolute inset-0 h-full w-full rounded-3xl bg-white object-contain transition-opacity duration-300 ${videoOk ? "opacity-100" : "opacity-0"}`}
                  />
                )}
              </button>
            </div>
          </div>
        </div>
        {SPARKS.map((c, i) => (
          <span key={c} aria-hidden className="spark pointer-events-none absolute left-1/2 top-1/3 -ml-2 opacity-0" style={{ color: c }}>
            <Icon name="heart" size={i === 1 ? 14 : 16} filled />
          </span>
        ))}
      </div>
      <span ref={shadow} aria-hidden className="-mt-1 h-3 w-[130px] rounded-full bg-fg/10 blur-md" />

      <div ref={text}>
        <h2 className="mt-3 text-screen">{view.name}</h2>
        <p className="mt-1 text-body text-mute">{view.summary}</p>
      </div>
    </section>
  );
}
