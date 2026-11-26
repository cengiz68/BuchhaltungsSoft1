import { parseChf } from "@/lib/accounting/money";
import { vatFromGross } from "@/lib/accounting/vat";
import { CATEGORIES, PAYMENT_METHODS, type Category, type PaymentMethod } from "./categories";
import { RATE_BP, type ReceiptExtraction } from "./schema";

export type ProposalLine = {
  rate: number; // Basispunkte
  gross: number; // Rappen
  vatCode: string | null; // z. B. "I81"
};

export type Proposal = {
  category: Category;
  debitAccount: string; // Kontonummer
  capitalized: boolean; // als Anlage aktiviert statt Aufwand
  ruleApplied: boolean; // gelernte Lieferantenregel verwendet
  payment: PaymentMethod | null;
  creditAccount: string | null;
  date: string;
  docNumber: string | null;
  description: string;
  totalGross: number;
  lines: ProposalLine[];
};

export type LearnedRule = { category: string; accountNumber: string };

/** "Hornbach Baumarkt AG" → "hornbach baumarkt" (für das Wiedererkennen von Lieferanten). */
export function supplierKey(supplier: string): string {
  return supplier
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\b(ag|gmbh|sa|sarl|sàrl|kg|co|inc|ltd|filiale)\b/g, " ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/**
 * MWST-Code nach Banana-Logik:
 * Material-/Waren-/DL-Aufwand (4xxx) → M, sonst (übriger Aufwand, Investitionen) → I.
 */
export function vatCodeFor(accountNumber: string, rateBp: number): string | null {
  if (rateBp === 0) return null;
  const suffix = { 810: "81", 260: "26", 380: "38" }[rateBp];
  if (!suffix) return null;
  const prefix = accountNumber.startsWith("4") && rateBp !== 380 ? "M" : "I";
  return `${prefix}${suffix}`;
}

/** Wandelt die KI-Antwort in einen Buchungsvorschlag um. Reine Funktion, ohne Datenbank. */
export function buildProposal(input: {
  extraction: ReceiptExtraction;
  capitalizationLimit: number; // Rappen
  rule?: LearnedRule | null;
  payment?: PaymentMethod | null;
}): Proposal {
  const { extraction: x, capitalizationLimit, rule } = input;

  const totalGross = parseChf(x.totalGross) ?? 0;
  let lines: ProposalLine[] = x.vatLines
    .map((l) => ({ rate: RATE_BP[l.rate], gross: parseChf(l.gross) ?? 0, vatCode: null }))
    .filter((l) => l.gross > 0);
  if (lines.length === 0 && totalGross > 0) lines = [{ rate: 0, gross: totalGross, vatCode: null }];

  const netTotal = lines.reduce((s, l) => s + l.gross - vatFromGross(l.gross, l.rate), 0);

  let category: Category = x.category;
  let debitAccount: string;
  let capitalized = false;
  let ruleApplied = false;

  if (rule && rule.category in CATEGORIES) {
    category = rule.category as Category;
    debitAccount = rule.accountNumber;
    ruleApplied = true;
  } else {
    const def: { expense: string; asset?: string } = CATEGORIES[category];
    if (def.asset && netTotal >= capitalizationLimit) {
      debitAccount = def.asset;
      capitalized = true;
    } else {
      debitAccount = def.expense;
    }
  }

  const hint = x.paymentHint;
  const payment = input.payment ?? (hint !== "unknown" ? hint : null);

  return {
    category,
    debitAccount,
    capitalized,
    ruleApplied,
    payment,
    creditAccount: payment ? PAYMENT_METHODS[payment].account : null,
    date: x.date,
    docNumber: x.docNumber,
    description: x.description || x.supplier,
    totalGross,
    lines: lines.map((l) => ({ ...l, vatCode: vatCodeFor(debitAccount, l.rate) })),
  };
}
