import { describe, expect, it } from "vitest";
import { buildProposal, supplierKey, vatCodeFor } from "./proposal";
import { checkExtraction } from "./checks";
import { PAYMENT_METHODS, PAYMENT_KEYS } from "./categories";
import { ReceiptExtraction, type ReceiptExtraction as RE } from "./schema";
import { KMU_ACCOUNTS, KMU_VAT_CODES } from "@/lib/accounting/kmu-kontenrahmen";
import { CATEGORIES } from "./categories";

const drill: RE = {
  isReceipt: true,
  supplier: "Hornbach Baumarkt AG",
  supplierVatNumber: "CHE-123.456.789 MWST",
  date: "2026-11-20",
  docNumber: "4711",
  currency: "CHF",
  totalGross: "108.10",
  vatLines: [{ rate: "8.1", gross: "108.10", vat: "8.10" }],
  items: [{ description: "Bohrmaschine Makita", amount: "108.10" }],
  category: "werkzeug",
  categoryConfidence: 0.95,
  description: "Bohrmaschine Makita",
  reasoning: "Eine Bohrmaschine ist ein Werkzeug.",
  paymentHint: "cash",
};

const LIMIT = 100000; // CHF 1'000

describe("buildProposal", () => {
  it("Werkzeug 108.10 bar → 6100 / 1000 mit I81", () => {
    const p = buildProposal({ extraction: drill, capitalizationLimit: LIMIT });
    expect(p.debitAccount).toBe("6100");
    expect(p.creditAccount).toBe("1000");
    expect(p.payment).toBe("cash");
    expect(p.capitalized).toBe(false);
    expect(p.lines).toEqual([{ rate: 810, gross: 10810, vatCode: "I81" }]);
    expect(p.totalGross).toBe(10810);
  });

  it("Werkzeug ab Aktivierungsgrenze (netto) → 1540", () => {
    const p = buildProposal({
      extraction: { ...drill, totalGross: "1621.50", vatLines: [{ rate: "8.1", gross: "1621.50", vat: "121.50" }] },
      capitalizationLimit: LIMIT,
    });
    expect(p.debitAccount).toBe("1540");
    expect(p.capitalized).toBe(true);
    expect(p.lines[0].vatCode).toBe("I81");
  });

  it("knapp unter der Grenze netto bleibt Aufwand", () => {
    // 1'080.00 brutto = 999.07 netto
    const p = buildProposal({
      extraction: { ...drill, totalGross: "1080.00", vatLines: [{ rate: "8.1", gross: "1080.00", vat: "80.93" }] },
      capitalizationLimit: LIMIT,
    });
    expect(p.debitAccount).toBe("6100");
  });

  it("Material → 4000 mit M81", () => {
    const p = buildProposal({ extraction: { ...drill, category: "material" }, capitalizationLimit: LIMIT });
    expect(p.debitAccount).toBe("4000");
    expect(p.lines[0].vatCode).toBe("M81");
  });

  it("gelernte Lieferantenregel hat Vorrang", () => {
    const p = buildProposal({
      extraction: drill,
      capitalizationLimit: LIMIT,
      rule: { category: "material", accountNumber: "4000" },
    });
    expect(p.ruleApplied).toBe(true);
    expect(p.category).toBe("material");
    expect(p.debitAccount).toBe("4000");
    expect(p.lines[0].vatCode).toBe("M81");
  });

  it("Coop-Quittung mit 2.6 % und 8.1 % ergibt zwei Zeilen", () => {
    const p = buildProposal({
      extraction: {
        ...drill,
        category: "verpflegung_reise",
        totalGross: "31.65",
        vatLines: [
          { rate: "2.6", gross: "20.85", vat: "0.53" },
          { rate: "8.1", gross: "10.80", vat: "0.81" },
        ],
      },
      capitalizationLimit: LIMIT,
    });
    expect(p.debitAccount).toBe("6640");
    expect(p.lines).toEqual([
      { rate: 260, gross: 2085, vatCode: "I26" },
      { rate: 810, gross: 1080, vatCode: "I81" },
    ]);
  });

  it("ohne MWST-Zeilen: eine Zeile ohne Code", () => {
    const p = buildProposal({ extraction: { ...drill, vatLines: [] }, capitalizationLimit: LIMIT });
    expect(p.lines).toEqual([{ rate: 0, gross: 10810, vatCode: null }]);
  });

  it("jede Zahlungsart führt zum richtigen Habenkonto", () => {
    for (const payment of PAYMENT_KEYS) {
      const p = buildProposal({ extraction: drill, capitalizationLimit: LIMIT, payment });
      expect(p.creditAccount).toBe(PAYMENT_METHODS[payment].account);
    }
  });

  it("unbekannte Zahlungsart: keine Vorauswahl", () => {
    const p = buildProposal({ extraction: { ...drill, paymentHint: "unknown" }, capitalizationLimit: LIMIT });
    expect(p.payment).toBeNull();
    expect(p.creditAccount).toBeNull();
  });
});

describe("Hilfsfunktionen", () => {
  it("normalisiert Lieferantennamen", () => {
    expect(supplierKey("Hornbach Baumarkt AG")).toBe("hornbach baumarkt");
    expect(supplierKey("HORNBACH Baumarkt (Schweiz) AG")).toBe("hornbach baumarkt schweiz");
    expect(supplierKey("Café Müller GmbH")).toBe("cafe muller");
  });

  it("MWST-Codes", () => {
    expect(vatCodeFor("6100", 810)).toBe("I81");
    expect(vatCodeFor("4200", 260)).toBe("M26");
    expect(vatCodeFor("6640", 380)).toBe("I38");
    expect(vatCodeFor("6100", 0)).toBeNull();
  });

  it("alle Kategorie- und Zahlungskonten existieren im KMU-Kontenrahmen, alle Codes ebenfalls", () => {
    const numbers = new Set(KMU_ACCOUNTS.map((a) => a.number));
    const codes = new Set(KMU_VAT_CODES.map((v) => v.code));
    for (const c of Object.values(CATEGORIES)) {
      expect(numbers.has(c.expense)).toBe(true);
      if ("asset" in c) expect(numbers.has(c.asset)).toBe(true);
      for (const rate of [810, 260, 380]) {
        for (const acc of ["asset" in c ? c.asset : c.expense, c.expense]) {
          const code = vatCodeFor(acc, rate);
          if (code) expect(codes.has(code)).toBe(true);
        }
      }
    }
    for (const p of Object.values(PAYMENT_METHODS)) expect(numbers.has(p.account)).toBe(true);
  });

  it("Zod-Schema akzeptiert das Beispiel", () => {
    expect(ReceiptExtraction.safeParse(drill).success).toBe(true);
  });
});

describe("checkExtraction", () => {
  it("keine Warnungen für sauberen Beleg", () => {
    expect(checkExtraction(drill)).toEqual([]);
  });

  it("erkennt Summenfehler", () => {
    const w = checkExtraction({ ...drill, totalGross: "120.00" });
    expect(w.some((m) => m.includes("Summe"))).toBe(true);
  });

  it("erkennt falsche MWST", () => {
    const w = checkExtraction({ ...drill, vatLines: [{ rate: "8.1", gross: "108.10", vat: "9.50" }] });
    expect(w.some((m) => m.includes("MWST 8.1"))).toBe(true);
  });

  it("erkennt Duplikate, Fremdwährung, Unsicherheit und Nicht-Belege", () => {
    expect(checkExtraction(drill, { sameFile: true, sameContent: false })[0]).toContain("bereits hochgeladen");
    expect(checkExtraction(drill, { sameFile: false, sameContent: true })[0]).toContain("gleichem Lieferanten");
    expect(checkExtraction({ ...drill, currency: "EUR" })[0]).toContain("EUR");
    expect(checkExtraction({ ...drill, categoryConfidence: 0.3 })[0]).toContain("unsicher");
    expect(checkExtraction({ ...drill, isReceipt: false })[0]).toContain("nicht wie ein Beleg");
  });
});
