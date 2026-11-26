import { z } from "zod";
import { CATEGORY_KEYS } from "./categories";

/** Strukturiertes Resultat der KI-Belegerkennung. Beträge als Text ("108.10"), nie als Float. */
export const ReceiptExtraction = z.object({
  isReceipt: z.boolean().describe("true, wenn das Dokument ein Beleg/Quittung/Rechnung ist"),
  supplier: z.string().describe("Name des Lieferanten/Geschäfts, z. B. 'Hornbach'"),
  supplierVatNumber: z.string().nullable().describe("MWST-/UID-Nummer des Lieferanten, falls sichtbar"),
  date: z.string().describe("Belegdatum im Format YYYY-MM-DD"),
  docNumber: z.string().nullable().describe("Beleg- oder Rechnungsnummer, falls sichtbar"),
  currency: z.string().describe("Währungscode, z. B. CHF"),
  totalGross: z.string().describe("Gesamtbetrag inkl. MWST, z. B. '108.10'"),
  vatLines: z
    .array(
      z.object({
        rate: z.enum(["8.1", "2.6", "3.8", "0"]).describe("MWST-Satz in Prozent"),
        gross: z.string().describe("Bruttobetrag zu diesem Satz inkl. MWST"),
        vat: z.string().describe("MWST-Betrag zu diesem Satz"),
      }),
    )
    .describe("Eine Zeile pro MWST-Satz auf dem Beleg"),
  items: z
    .array(z.object({ description: z.string(), amount: z.string() }))
    .describe("Wichtigste Positionen (max. 10)"),
  category: z.enum(CATEGORY_KEYS).describe("Passendste Buchhaltungskategorie"),
  categoryConfidence: z.number().describe("Sicherheit der Kategorie zwischen 0 und 1"),
  description: z.string().describe("Kurze Buchungsbeschreibung auf Deutsch, z. B. 'Bohrmaschine Makita'"),
  reasoning: z.string().describe("Ein Satz auf Deutsch, warum diese Kategorie gewählt wurde"),
  paymentHint: z
    .enum(["cash", "bank", "card", "invoice", "unknown"])
    .describe("Zahlungsart, falls auf dem Beleg erkennbar (Bar, Karte, Rechnung mit Zahlungsfrist …)"),
});

export type ReceiptExtraction = z.infer<typeof ReceiptExtraction>;

export const RATE_BP = { "8.1": 810, "2.6": 260, "3.8": 380, "0": 0 } as const;
