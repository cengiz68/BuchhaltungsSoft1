import { describe, expect, it } from "vitest";
import { formatChf, parseChf, roundTo5Rappen } from "./money";
import { vatFromGross } from "./vat";
import { buildPostings, reversePostings, type EntryInput } from "./postings";
import { computeBalances, summarize } from "./balances";
import { KMU_ACCOUNTS, KMU_VAT_CODES } from "./kmu-kontenrahmen";

describe("money", () => {
  it("parst Schweizer Schreibweisen in Rappen", () => {
    expect(parseChf("108.10")).toBe(10810);
    expect(parseChf("1'234.5")).toBe(123450);
    expect(parseChf("1’000")).toBe(100000);
    expect(parseChf("12,35")).toBe(1235);
    expect(parseChf(" 0.05 ")).toBe(5);
  });

  it("lehnt ungültige Beträge ab", () => {
    expect(parseChf("")).toBeNull();
    expect(parseChf("abc")).toBeNull();
    expect(parseChf("1.234")).toBeNull(); // mehr als 2 Nachkommastellen
    expect(parseChf("-5")).toBeNull();
  });

  it("formatiert Rappen als CHF", () => {
    expect(formatChf(10810)).toBe("108.10");
    expect(formatChf(123456789)).toBe("1’234’567.89");
    expect(formatChf(-500)).toBe("-5.00");
    expect(formatChf(0)).toBe("0.00");
  });

  it("rundet auf 5 Rappen", () => {
    expect(roundTo5Rappen(10812)).toBe(10810);
    expect(roundTo5Rappen(10813)).toBe(10815);
    expect(roundTo5Rappen(10817)).toBe(10815);
    expect(roundTo5Rappen(10818)).toBe(10820);
  });
});

describe("vat", () => {
  it("spaltet MWST aus dem Bruttobetrag ab", () => {
    expect(vatFromGross(10810, 810)).toBe(810); // 108.10 inkl. 8.1 % → 8.10
    expect(vatFromGross(10260, 260)).toBe(260); // 2.6 %
    expect(vatFromGross(10380, 380)).toBe(380); // 3.8 %
    expect(vatFromGross(10000, 0)).toBe(0);
    expect(vatFromGross(999, 810)).toBe(75); // 9.99 → 0.7486 → 0.75
  });
});

const base: Omit<EntryInput, "vat"> = {
  debitAccountId: "6100",
  creditAccountId: "1000",
  amount: 10810,
};

function sum(postings: { debit: number; credit: number }[]) {
  return postings.reduce(
    (s, p) => ({ debit: s.debit + p.debit, credit: s.credit + p.credit }),
    { debit: 0, credit: 0 },
  );
}

describe("postings", () => {
  it("bucht ohne MWST eine Soll- und eine Habenzeile", () => {
    const p = buildPostings({ ...base, vat: null });
    expect(p).toEqual([
      { accountId: "6100", debit: 10810, credit: 0 },
      { accountId: "1000", debit: 0, credit: 10810 },
    ]);
  });

  it("Einkauf mit Vorsteuer: netto auf Aufwand, MWST auf Vorsteuerkonto", () => {
    const p = buildPostings({
      ...base,
      vat: { rate: 810, kind: "INPUT", accountId: "1171" },
    });
    expect(p).toEqual([
      { accountId: "6100", debit: 10000, credit: 0 },
      { accountId: "1171", debit: 810, credit: 0 },
      { accountId: "1000", debit: 0, credit: 10810 },
    ]);
    const s = sum(p);
    expect(s.debit).toBe(s.credit);
  });

  it("Verkauf mit Umsatzsteuer: netto auf Ertrag, MWST auf 2200", () => {
    const p = buildPostings({
      debitAccountId: "1020",
      creditAccountId: "3200",
      amount: 54050,
      vat: { rate: 810, kind: "OUTPUT", accountId: "2200" },
    });
    expect(p).toEqual([
      { accountId: "1020", debit: 54050, credit: 0 },
      { accountId: "3200", debit: 0, credit: 50000 },
      { accountId: "2200", debit: 0, credit: 4050 },
    ]);
  });

  it("lehnt gleiches Soll- und Habenkonto und Nullbeträge ab", () => {
    expect(() =>
      buildPostings({ ...base, creditAccountId: "6100", vat: null }),
    ).toThrow();
    expect(() => buildPostings({ ...base, amount: 0, vat: null })).toThrow();
  });

  it("Storno kehrt jede Zeile um", () => {
    const p = buildPostings({
      ...base,
      vat: { rate: 810, kind: "INPUT", accountId: "1171" },
    });
    const r = reversePostings(p);
    expect(r[0]).toEqual({ accountId: "6100", debit: 0, credit: 10000 });
    const total = computeBalances([...p, ...r]);
    for (const v of total.values()) expect(v).toBe(0);
  });
});

describe("balances", () => {
  const types = new Map([
    ["1000", "ASSET"],
    ["1020", "ASSET"],
    ["1171", "ASSET"],
    ["2200", "LIABILITY"],
    ["2800", "LIABILITY"],
    ["3200", "REVENUE"],
    ["6100", "EXPENSE"],
  ] as const);

  it("berechnet Bilanz und Erfolgsrechnung", () => {
    const lines = [
      // Kapitaleinlage 20'000 auf die Bank
      ...buildPostings({
        debitAccountId: "1020",
        creditAccountId: "2800",
        amount: 2000000,
        vat: null,
      }),
      // Verkauf 540.50 inkl. MWST
      ...buildPostings({
        debitAccountId: "1020",
        creditAccountId: "3200",
        amount: 54050,
        vat: { rate: 810, kind: "OUTPUT", accountId: "2200" },
      }),
      // Werkzeug 108.10 bar
      ...buildPostings({
        debitAccountId: "6100",
        creditAccountId: "1000",
        amount: 10810,
        vat: { rate: 810, kind: "INPUT", accountId: "1171" },
      }),
    ];
    const balances = computeBalances(lines);
    expect(balances.get("1000")).toBe(-10810);
    expect(balances.get("1020")).toBe(2054050);

    const s = summarize(balances, types);
    expect(s.revenue).toBe(50000);
    expect(s.expense).toBe(10000);
    expect(s.profit).toBe(40000);
    // Aktiven = Passiven + Gewinn
    expect(s.assets).toBe(s.liabilities + s.profit);
  });
});

describe("KMU-Kontenrahmen", () => {
  it("hat eindeutige Kontonummern und alle Kernkonten", () => {
    const numbers = KMU_ACCOUNTS.map((a) => a.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    for (const n of ["1000", "1020", "1170", "1171", "1540", "2000", "2050", "2200", "2850", "6100"]) {
      expect(numbers).toContain(n);
    }
  });

  it("jeder MWST-Code verweist auf ein vorhandenes Konto", () => {
    const numbers = new Set(KMU_ACCOUNTS.map((a) => a.number));
    for (const v of KMU_VAT_CODES) expect(numbers.has(v.accountNumber)).toBe(true);
  });
});
