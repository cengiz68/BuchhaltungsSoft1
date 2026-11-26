// Geldbeträge werden überall als Ganzzahl in Rappen geführt, nie als Float.

/** Parst Eingaben wie "108.10", "1'234.50", "12,35" in Rappen. Gibt null bei ungültiger Eingabe. */
export function parseChf(input: string): number | null {
  const cleaned = input.trim().replace(/['’\s]/g, "");
  if (!/^\d+([.,]\d{1,2})?$/.test(cleaned)) return null;
  const [francs, rappen = ""] = cleaned.split(/[.,]/);
  return Number(francs) * 100 + Number(rappen.padEnd(2, "0"));
}

/** Formatiert Rappen im Schweizer Format: 123456789 → "1’234’567.89". */
export function formatChf(rappen: number): string {
  const sign = rappen < 0 ? "-" : "";
  const abs = Math.abs(rappen);
  const francs = Math.floor(abs / 100)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, "’");
  return `${sign}${francs}.${(abs % 100).toString().padStart(2, "0")}`;
}

/** Rundet auf 5 Rappen (Barzahlung). */
export function roundTo5Rappen(rappen: number): number {
  return Math.round(rappen / 5) * 5;
}
