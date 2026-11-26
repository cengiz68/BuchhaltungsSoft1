import { vatFromGross } from "./vat";

export type Posting = { accountId: string; debit: number; credit: number };

export type VatInput = {
  rate: number; // Basispunkte
  kind: "INPUT" | "OUTPUT";
  accountId: string; // Vorsteuer- oder Umsatzsteuerkonto
};

export type EntryInput = {
  debitAccountId: string;
  creditAccountId: string;
  amount: number; // brutto in Rappen
  vat: VatInput | null;
};

/**
 * Leitet aus einer Buchung im Banana-Stil (Soll / Haben / Bruttobetrag / MWST-Code)
 * die einzelnen Kontobewegungen ab.
 *
 * - Vorsteuer (Einkauf): Sollkonto erhält den Nettobetrag, das Vorsteuerkonto die MWST.
 * - Umsatzsteuer (Verkauf): Habenkonto erhält den Nettobetrag, das Umsatzsteuerkonto die MWST.
 */
export function buildPostings(entry: EntryInput): Posting[] {
  const { debitAccountId, creditAccountId, amount, vat } = entry;
  if (!Number.isInteger(amount) || amount <= 0) {
    throw new Error("Der Betrag muss grösser als 0 sein.");
  }
  if (debitAccountId === creditAccountId) {
    throw new Error("Soll- und Habenkonto müssen verschieden sein.");
  }

  const vatAmount = vat ? vatFromGross(amount, vat.rate) : 0;
  if (!vat || vatAmount === 0) {
    return [
      { accountId: debitAccountId, debit: amount, credit: 0 },
      { accountId: creditAccountId, debit: 0, credit: amount },
    ];
  }

  const net = amount - vatAmount;
  if (vat.kind === "INPUT") {
    return [
      { accountId: debitAccountId, debit: net, credit: 0 },
      { accountId: vat.accountId, debit: vatAmount, credit: 0 },
      { accountId: creditAccountId, debit: 0, credit: amount },
    ];
  }
  return [
    { accountId: debitAccountId, debit: amount, credit: 0 },
    { accountId: creditAccountId, debit: 0, credit: net },
    { accountId: vat.accountId, debit: 0, credit: vatAmount },
  ];
}

/** Gegenbuchung für ein Storno: Soll und Haben werden vertauscht. */
export function reversePostings(postings: Posting[]): Posting[] {
  return postings.map((p) => ({
    accountId: p.accountId,
    debit: p.credit,
    credit: p.debit,
  }));
}
