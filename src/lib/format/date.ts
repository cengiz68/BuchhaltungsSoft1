/** "2026-11-26" → Date (UTC-Mitternacht), passend zu @db.Date. */
export function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Date → "26.11.2026" */
export function formatDate(d: Date): string {
  const iso = d.toISOString().slice(0, 10);
  const [y, m, day] = iso.split("-");
  return `${day}.${m}.${y}`;
}

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10);
}
