export const pad = (n: number) => String(n).padStart(2, "0");

/** YYYY-MM-DD en hora local. */
export function dateKey(d: Date | string): string {
  const x = typeof d === "string" ? new Date(d) : d;
  return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`;
}

export function fromKey(k: string): Date {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

/** Lunes de la semana de `d`. */
export function startOfWeek(d: Date): Date {
  const x = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const dow = (x.getDay() + 6) % 7;
  return addDays(x, -dow);
}

/** 42 celdas (6 semanas) que cubren el mes, empezando en lunes. */
export function monthGrid(year: number, month: number): Date[] {
  const first = startOfWeek(new Date(year, month, 1));
  return Array.from({ length: 42 }, (_, i) => addDays(first, i));
}

export const WEEKDAYS = ["L", "M", "X", "J", "V", "S", "D"];

export function dayTitle(key: string): string {
  const diff = Math.round((fromKey(key).getTime() - fromKey(dateKey(new Date())).getTime()) / 864e5);
  if (diff === 0) return "Hoy";
  if (diff === 1) return "Mañana";
  if (diff === -1) return "Ayer";
  return fromKey(key).toLocaleDateString("es", { weekday: "long", day: "numeric", month: "long" });
}
