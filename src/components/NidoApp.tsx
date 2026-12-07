"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import { dateKey } from "@/lib/dates";
import { filterEvents, PRIORITY_RANK } from "@/lib/select";
import { bootstrap } from "@/lib/sync";
import { useNido } from "@/lib/store";
import { BottomBar, type Tab } from "./BottomBar";
import { CalendarTab } from "./CalendarTab";
import { CreateEventSheet } from "./CreateEventSheet";
import { DynamicIsland } from "./DynamicIsland";
import { EventList } from "./EventCard";
import { EventDetailSheet } from "./EventDetailSheet";
import { FamilyStrip } from "./FamilyStrip";
import { Header } from "./Header";
import { MascotStage } from "./MascotStage";
import { Gate } from "./Onboarding";
import { NotesTab } from "./NotesTab";
import { ProfileSheet } from "./ProfileSheet";
import { Sheet } from "./Sheet";
import { TribePanel } from "./TribePanel";

gsap.registerPlugin(useGSAP);

export default function NidoApp() {
  const events = useNido((s) => s.events);
  const filterId = useNido((s) => s.filterId);
  const status = useNido((s) => s.status);
  const syncError = useNido((s) => s.syncError);
  const [tab, setTab] = useState<Tab>("inicio");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [family, setFamily] = useState(false);
  const [profile, setProfile] = useState<false | "new" | string>(false);
  const view = useRef<HTMLElement>(null);

  const today = useMemo(
    () =>
      filterEvents(events, filterId)
        .filter((e) => dateKey(e.starts_at) === dateKey(new Date()))
        .sort((a, b) => a.starts_at.localeCompare(b.starts_at) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]),
    [events, filterId],
  );

  // Cambio de vista: opacity 0→1, y 10→0, 0.32s
  useGSAP(
    () => {
      gsap.fromTo(view.current, { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: 0.32, ease: "power3.out", clearProps: "opacity,transform" });
    },
    { dependencies: [tab] },
  );

  useEffect(() => {
    void bootstrap();
  }, []);

  if (status !== "ready") return <Gate />;

  return (
    <div className="mx-auto min-h-dvh w-full max-w-md px-4 pb-[calc(var(--safe-bottom)+7rem)] pt-[calc(var(--safe-top)+0.75rem)]">
      <DynamicIsland />
      {syncError && (
        <p role="alert" className="mb-2 flex items-center justify-between gap-2 rounded-2xl bg-fg px-4 py-2 text-meta text-page">
          <span>{syncError}</span>
          <button onClick={() => useNido.setState({ syncError: null })} aria-label="Cerrar aviso" className="min-h-tap min-w-tap font-semibold">OK</button>
        </p>
      )}

      <main ref={view}>
        {tab === "inicio" && (
          <>
            <Header onFamily={() => setFamily(true)} />
            <FamilyStrip />
            <MascotStage />
            <div className="mt-6 flex items-baseline justify-between">
              <h2 className="text-block">Para hoy</h2>
              <button onClick={() => setTab("calendario")} className="min-h-tap text-meta font-semibold text-violet-ink">Ver calendario</button>
            </div>
            <EventList events={today} onOpen={setDetailId} empty="Hoy no hay nada programado. Toca + para añadir un compromiso." />
          </>
        )}
        {tab === "calendario" && <CalendarTab onOpen={setDetailId} />}
        {tab === "notas" && <NotesTab onOpenEvent={setDetailId} />}
      </main>

      <BottomBar tab={tab} onTab={setTab} onAdd={() => setCreating(true)} />
      <EventDetailSheet
        eventId={detailId} onClose={() => setDetailId(null)}
        onEdit={(id) => { setDetailId(null); setEditingId(id); }}
      />
      <CreateEventSheet
        open={creating} eventId={editingId}
        onClose={() => { setCreating(false); setEditingId(null); }}
      />
      <Sheet open={family} onClose={() => setFamily(false)} title="Tu tribu">
        <TribePanel onProfile={(t) => { setFamily(false); setProfile(t); }} />
      </Sheet>
      <ProfileSheet target={profile} onClose={() => setProfile(false)} />
    </div>
  );
}
