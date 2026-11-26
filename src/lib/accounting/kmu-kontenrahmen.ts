import type { AccountTypeName } from "./balances";

export type AccountTemplate = {
  number: string;
  name: string;
  type: AccountTypeName;
  group: string;
};

/**
 * Vereinfachter Schweizer KMU-Kontenrahmen als Vorlage für neue Firmen.
 * Jede Firma kann danach eigene Konten ergänzen.
 */
export const KMU_ACCOUNTS: AccountTemplate[] = [
  // 1 Aktiven
  { number: "1000", name: "Kasse", type: "ASSET", group: "Flüssige Mittel" },
  { number: "1020", name: "Bank", type: "ASSET", group: "Flüssige Mittel" },
  { number: "1100", name: "Forderungen aus Lieferungen und Leistungen (Debitoren)", type: "ASSET", group: "Forderungen" },
  { number: "1109", name: "Delkredere", type: "ASSET", group: "Forderungen" },
  { number: "1170", name: "Vorsteuer MWST Material, Waren, Dienstleistungen", type: "ASSET", group: "Übrige kurzfristige Forderungen" },
  { number: "1171", name: "Vorsteuer MWST Investitionen, übriger Betriebsaufwand", type: "ASSET", group: "Übrige kurzfristige Forderungen" },
  { number: "1176", name: "Verrechnungssteuer", type: "ASSET", group: "Übrige kurzfristige Forderungen" },
  { number: "1200", name: "Handelswaren", type: "ASSET", group: "Vorräte" },
  { number: "1300", name: "Aktive Rechnungsabgrenzungen", type: "ASSET", group: "Aktive Rechnungsabgrenzungen" },
  { number: "1500", name: "Maschinen und Apparate", type: "ASSET", group: "Mobile Sachanlagen" },
  { number: "1510", name: "Mobiliar und Einrichtungen", type: "ASSET", group: "Mobile Sachanlagen" },
  { number: "1520", name: "Büromaschinen, Informatik, Kommunikationstechnologie", type: "ASSET", group: "Mobile Sachanlagen" },
  { number: "1530", name: "Fahrzeuge", type: "ASSET", group: "Mobile Sachanlagen" },
  { number: "1540", name: "Werkzeuge und Geräte", type: "ASSET", group: "Mobile Sachanlagen" },
  { number: "1600", name: "Geschäftsliegenschaften", type: "ASSET", group: "Immobile Sachanlagen" },

  // 2 Passiven
  { number: "2000", name: "Verbindlichkeiten aus Lieferungen und Leistungen (Kreditoren)", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2050", name: "Kreditkarte", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2100", name: "Bankverbindlichkeiten", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2200", name: "Geschuldete MWST (Umsatzsteuer)", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2201", name: "Abrechnungskonto MWST", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2270", name: "Sozialversicherungen", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2300", name: "Passive Rechnungsabgrenzungen", type: "LIABILITY", group: "Kurzfristiges Fremdkapital" },
  { number: "2400", name: "Bankdarlehen", type: "LIABILITY", group: "Langfristiges Fremdkapital" },
  { number: "2450", name: "Darlehen", type: "LIABILITY", group: "Langfristiges Fremdkapital" },
  { number: "2800", name: "Eigenkapital", type: "LIABILITY", group: "Eigenkapital" },
  { number: "2850", name: "Privatkonto", type: "LIABILITY", group: "Eigenkapital" },
  { number: "2900", name: "Gesetzliche Gewinnreserve", type: "LIABILITY", group: "Eigenkapital" },
  { number: "2970", name: "Gewinnvortrag / Verlustvortrag", type: "LIABILITY", group: "Eigenkapital" },

  // 3 Betrieblicher Ertrag
  { number: "3000", name: "Produktionserlöse", type: "REVENUE", group: "Betrieblicher Ertrag" },
  { number: "3200", name: "Handelserlöse", type: "REVENUE", group: "Betrieblicher Ertrag" },
  { number: "3400", name: "Dienstleistungserlöse", type: "REVENUE", group: "Betrieblicher Ertrag" },
  { number: "3600", name: "Übrige Erlöse", type: "REVENUE", group: "Betrieblicher Ertrag" },
  { number: "3800", name: "Erlösminderungen", type: "REVENUE", group: "Betrieblicher Ertrag" },

  // 4 Material- und Warenaufwand
  { number: "4000", name: "Materialaufwand", type: "EXPENSE", group: "Material- und Warenaufwand" },
  { number: "4200", name: "Handelswarenaufwand", type: "EXPENSE", group: "Material- und Warenaufwand" },
  { number: "4400", name: "Aufwand für bezogene Dienstleistungen", type: "EXPENSE", group: "Material- und Warenaufwand" },
  { number: "4900", name: "Aufwandminderungen", type: "EXPENSE", group: "Material- und Warenaufwand" },

  // 5 Personalaufwand
  { number: "5000", name: "Lohnaufwand", type: "EXPENSE", group: "Personalaufwand" },
  { number: "5700", name: "Sozialversicherungsaufwand", type: "EXPENSE", group: "Personalaufwand" },
  { number: "5800", name: "Übriger Personalaufwand", type: "EXPENSE", group: "Personalaufwand" },

  // 6 Übriger betrieblicher Aufwand
  { number: "6000", name: "Raumaufwand / Miete", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6100", name: "Unterhalt, Reparaturen, Ersatz (inkl. Kleinwerkzeuge)", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6200", name: "Fahrzeug- und Transportaufwand", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6210", name: "Treibstoffe", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6300", name: "Sachversicherungen, Abgaben, Gebühren", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6400", name: "Energie- und Entsorgungsaufwand", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6500", name: "Büromaterial und Verwaltungsaufwand", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6510", name: "Telefon, Internet, Porti", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6530", name: "Buchführungs- und Beratungsaufwand", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6570", name: "Informatikaufwand / Software", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6600", name: "Werbeaufwand", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6640", name: "Reise- und Repräsentationsaufwand / Verpflegung", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6700", name: "Sonstiger betrieblicher Aufwand", type: "EXPENSE", group: "Übriger betrieblicher Aufwand" },
  { number: "6800", name: "Abschreibungen", type: "EXPENSE", group: "Abschreibungen" },
  { number: "6900", name: "Finanzaufwand", type: "EXPENSE", group: "Finanzergebnis" },
  { number: "6950", name: "Finanzertrag", type: "REVENUE", group: "Finanzergebnis" },

  // 8 Betriebsfremdes, Ausserordentliches, Steuern
  { number: "8000", name: "Betriebsfremder Aufwand", type: "EXPENSE", group: "Betriebsfremdes und Ausserordentliches" },
  { number: "8100", name: "Betriebsfremder Ertrag", type: "REVENUE", group: "Betriebsfremdes und Ausserordentliches" },
  { number: "8500", name: "Ausserordentlicher Aufwand", type: "EXPENSE", group: "Betriebsfremdes und Ausserordentliches" },
  { number: "8510", name: "Ausserordentlicher Ertrag", type: "REVENUE", group: "Betriebsfremdes und Ausserordentliches" },
  { number: "8900", name: "Direkte Steuern", type: "EXPENSE", group: "Steuern" },
];

export type VatCodeTemplate = {
  code: string;
  description: string;
  rate: number; // Basispunkte
  kind: "INPUT" | "OUTPUT";
  accountNumber: string;
};

/**
 * MWST-Codes nach Banana-Logik:
 * V = Umsatzsteuer (Verkauf), M = Vorsteuer Material/Waren/DL, I = Vorsteuer Investitionen/übriger Betriebsaufwand.
 */
export const KMU_VAT_CODES: VatCodeTemplate[] = [
  { code: "V81", description: "Umsatzsteuer Normalsatz 8.1 %", rate: 810, kind: "OUTPUT", accountNumber: "2200" },
  { code: "V26", description: "Umsatzsteuer reduzierter Satz 2.6 %", rate: 260, kind: "OUTPUT", accountNumber: "2200" },
  { code: "V38", description: "Umsatzsteuer Beherbergung 3.8 %", rate: 380, kind: "OUTPUT", accountNumber: "2200" },
  { code: "M81", description: "Vorsteuer Material/Waren/DL 8.1 %", rate: 810, kind: "INPUT", accountNumber: "1170" },
  { code: "M26", description: "Vorsteuer Material/Waren/DL 2.6 %", rate: 260, kind: "INPUT", accountNumber: "1170" },
  { code: "I81", description: "Vorsteuer Investitionen/übriger Aufwand 8.1 %", rate: 810, kind: "INPUT", accountNumber: "1171" },
  { code: "I26", description: "Vorsteuer Investitionen/übriger Aufwand 2.6 %", rate: 260, kind: "INPUT", accountNumber: "1171" },
  { code: "I38", description: "Vorsteuer Beherbergung 3.8 %", rate: 380, kind: "INPUT", accountNumber: "1171" },
];
