import type { EventMessage, Family, FamilyEvent, Member } from "./types";

const FAM = "fam-1";

/** ISO de hoy + offset de días a la hora indicada. */
function at(dayOffset: number, hour: number, minute = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

export const family: Family = { id: FAM, name: "Familia Salazar", invite_code: "NIDO2026" };

export const members: Member[] = [
  { id: "m-mama", family_id: FAM, name: "Genesis", nickname: "Mamá", age: 34, relationship: "mamá", role: "admin", pet: "mochi" },
  { id: "m-papa", family_id: FAM, name: "Brian", nickname: "Papá", age: 36, relationship: "papá", role: "admin", pet: "bunny" },
  { id: "m-sofi", family_id: FAM, name: "Sofía", nickname: "Sofi", age: 9, relationship: "hija", role: "member", pet: "dango" },
  { id: "m-leo", family_id: FAM, name: "Leonardo", nickname: "Leo", age: 6, relationship: "hijo", role: "member", pet: "tofu" },
];

export const events: FamilyEvent[] = [
  { id: "e-1", family_id: FAM, title: "Tarea de matemáticas", starts_at: at(0, 17), category: "school", priority: "important", assign_all: false, assignees: ["m-sofi"], status: "pending" },
  { id: "e-2", family_id: FAM, title: "Cita con el pediatra", starts_at: at(0, 18, 30), category: "health", priority: "urgent", assign_all: false, assignees: ["m-leo", "m-mama"], status: "pending" },
  { id: "e-3", family_id: FAM, title: "Recoger juguetes", starts_at: at(0, 19), category: "home", priority: "normal", assign_all: false, assignees: ["m-leo"], status: "completed" },
  { id: "e-4", family_id: FAM, title: "Cena en familia", starts_at: at(0, 20), category: "social", priority: "normal", assign_all: true, assignees: [], status: "pending" },
  { id: "e-5", family_id: FAM, title: "Entrenamiento de fútbol", starts_at: at(1, 16), category: "sport", priority: "normal", assign_all: false, assignees: ["m-sofi"], status: "pending" },
  { id: "e-6", family_id: FAM, title: "Limpiar el cuarto", starts_at: at(1, 11), category: "home", priority: "important", assign_all: false, assignees: ["m-sofi", "m-leo"], status: "pending" },
  { id: "e-7", family_id: FAM, title: "Reunión de padres en la escuela", starts_at: at(2, 9), category: "school", priority: "urgent", assign_all: false, assignees: ["m-mama", "m-papa"], status: "pending" },
  { id: "e-8", family_id: FAM, title: "Leer 20 minutos", starts_at: at(-1, 20), category: "school", priority: "normal", assign_all: false, assignees: ["m-sofi"], status: "approved" },
  { id: "e-9", family_id: FAM, title: "Ordenar la mochila", starts_at: at(-2, 19), category: "school", priority: "normal", assign_all: false, assignees: ["m-leo"], status: "approved" },
  { id: "e-10", family_id: FAM, title: "Compras de la semana", starts_at: at(-2, 11), category: "home", priority: "important", assign_all: false, assignees: ["m-mama"], status: "approved" },
  { id: "e-11", family_id: FAM, title: "Pasear al perro", starts_at: at(-3, 8), category: "sport", priority: "normal", assign_all: false, assignees: ["m-sofi"], status: "approved" },
  { id: "e-12", family_id: FAM, title: "Pagar la luz", starts_at: at(-4, 10), category: "home", priority: "urgent", assign_all: false, assignees: ["m-mama"], status: "approved" },
  { id: "e-13", family_id: FAM, title: "Noche de juegos", starts_at: at(4, 19), category: "social", priority: "normal", assign_all: true, assignees: [], status: "pending" },
];

export const messages: EventMessage[] = [
  { id: "c-1", event_id: "e-1", author_id: "m-mama", body: "Sofi, recuerda traer el cuaderno rojo 📘", created_at: at(0, 9) },
  { id: "c-2", event_id: "e-1", author_id: "m-sofi", body: "¡Listo! Ya empecé ✏️", created_at: at(0, 12) },
  { id: "c-3", event_id: "e-2", author_id: "m-papa", body: "Yo llevo el carnet de vacunas.", created_at: at(0, 10) },
];
