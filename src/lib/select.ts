import type { FamilyEvent, Member } from "./types";

/** Eventos visibles para un filtro familiar ("all" o Member.id). */
export function filterEvents(events: FamilyEvent[], filterId: string): FamilyEvent[] {
  if (filterId === "all") return events;
  return events.filter((e) => e.assign_all || e.assignees.includes(filterId));
}

export const CATEGORY_LABEL = {
  school: "Escuela",
  health: "Salud",
  home: "Hogar",
  sport: "Deporte",
  social: "Social",
  other: "Otro",
} as const;

export const PRIORITY_LABEL = { normal: "Normal", important: "Importante", urgent: "Urgente" } as const;

export const PRIORITY_RANK = { urgent: 0, important: 1, normal: 2 } as const;
export const PRIORITY_TINT = {
  normal: "var(--tint-normal)",
  important: "var(--tint-important)",
  urgent: "var(--tint-urgent)",
} as const;
export const PRIORITY_COLOR = {
  normal: "var(--priority-normal)",
  important: "var(--priority-important)",
  urgent: "var(--priority-urgent)",
} as const;

/** Editar, completar, aprobar, eliminar y comentar: solo el creador y los involucrados (igual que las RLS). */
export function canManageEvent(event: FamilyEvent, currentMember: Member | undefined): boolean {
  if (!currentMember) return false;
  return event.assign_all || event.created_by === currentMember.id || event.assignees.includes(currentMember.id);
}
