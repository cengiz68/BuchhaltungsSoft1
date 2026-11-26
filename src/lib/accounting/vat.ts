/** MWST-Anteil aus einem Bruttobetrag. rate in Basispunkten (8.1 % = 810). */
export function vatFromGross(grossRappen: number, rateBp: number): number {
  if (rateBp === 0) return 0;
  return Math.round((grossRappen * rateBp) / (10000 + rateBp));
}

/** Satz für die Anzeige: 810 → "8.1 %". */
export function formatRate(rateBp: number): string {
  return `${(rateBp / 100).toString()} %`;
}
