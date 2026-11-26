import { parseChf } from "@/lib/accounting/money";
import { vatFromGross } from "@/lib/accounting/vat";
import { RATE_BP, type ReceiptExtraction } from "./schema";

export type DuplicateInfo = { sameFile: boolean; sameContent: boolean };

/** Plausibilitätsprüfungen auf dem KI-Resultat. Liefert verständliche Warnungen (Deutsch). */
export function checkExtraction(x: ReceiptExtraction, duplicate?: DuplicateInfo): string[] {
  const warnings: string[] = [];

  if (!x.isReceipt) warnings.push("Das Dokument sieht nicht wie ein Beleg aus.");
  if (x.currency.toUpperCase() !== "CHF") {
    warnings.push(`Währung ${x.currency}: Fremdwährungen werden noch nicht umgerechnet. Bitte CHF-Betrag prüfen.`);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(x.date)) warnings.push("Datum nicht erkannt, bitte prüfen.");
  if (x.categoryConfidence < 0.6) warnings.push("Die KI ist bei der Kategorie unsicher, bitte prüfen.");

  const total = parseChf(x.totalGross);
  if (total === null || total === 0) warnings.push("Gesamtbetrag nicht erkannt.");

  if (x.vatLines.length === 0) {
    warnings.push("Keine MWST erkannt – es wird ohne Vorsteuer gebucht.");
  } else {
    const sum = x.vatLines.reduce((s, l) => s + (parseChf(l.gross) ?? 0), 0);
    if (total !== null && Math.abs(sum - total) > 2) {
      warnings.push("Die Summe der MWST-Zeilen stimmt nicht mit dem Total überein.");
    }
    for (const l of x.vatLines) {
      const gross = parseChf(l.gross);
      const vat = parseChf(l.vat);
      if (gross === null || vat === null) continue;
      const expected = vatFromGross(gross, RATE_BP[l.rate]);
      if (Math.abs(expected - vat) > 2) {
        warnings.push(`MWST ${l.rate} %: Betrag auf dem Beleg weicht von der Berechnung ab.`);
      }
    }
  }

  if (duplicate?.sameFile) warnings.push("Diese Datei wurde bereits hochgeladen (mögliches Duplikat).");
  else if (duplicate?.sameContent) {
    warnings.push("Ein Beleg mit gleichem Lieferanten, Datum und Betrag existiert bereits (mögliches Duplikat).");
  }
  return warnings;
}
