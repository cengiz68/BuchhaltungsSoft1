// Kategorien, die die KI erkennen kann, und ihre Standardkonten (KMU-Kontenrahmen).
// expense = Aufwandkonto; asset = Anlagekonto, wenn der Betrag die Aktivierungsgrenze erreicht.

export const CATEGORIES = {
  werkzeug: { label: "Werkzeug", expense: "6100", asset: "1540" },
  maschine: { label: "Maschine / Gerät", expense: "6100", asset: "1500" },
  informatik_hardware: { label: "Informatik-Hardware", expense: "6570", asset: "1520" },
  mobiliar: { label: "Mobiliar / Einrichtung", expense: "6100", asset: "1510" },
  software: { label: "Software / Abo", expense: "6570" },
  buero_material: { label: "Büromaterial", expense: "6500" },
  treibstoff: { label: "Treibstoff", expense: "6210" },
  fahrzeug: { label: "Fahrzeugaufwand", expense: "6200" },
  verpflegung_reise: { label: "Verpflegung / Reise", expense: "6640" },
  telefon_internet: { label: "Telefon / Internet / Porto", expense: "6510" },
  miete: { label: "Miete / Raum", expense: "6000" },
  energie: { label: "Energie / Entsorgung", expense: "6400" },
  versicherung_gebuehren: { label: "Versicherung / Gebühren", expense: "6300" },
  werbung: { label: "Werbung", expense: "6600" },
  material: { label: "Material (Produktion)", expense: "4000" },
  handelswaren: { label: "Handelswaren", expense: "4200" },
  fremdleistung: { label: "Fremdleistung / Subunternehmer", expense: "4400" },
  beratung: { label: "Beratung / Treuhand", expense: "6530" },
  sonstiges: { label: "Sonstiges", expense: "6700" },
} as const satisfies Record<string, { label: string; expense: string; asset?: string }>;

export type Category = keyof typeof CATEGORIES;
export const CATEGORY_KEYS = Object.keys(CATEGORIES) as [Category, ...Category[]];

export function isCategory(value: string): value is Category {
  return value in CATEGORIES;
}

// Zahlungsarten und ihre Habenkonten.
export const PAYMENT_METHODS = {
  cash: { label: "Bar", account: "1000" },
  bank: { label: "Bank", account: "1020" },
  card: { label: "Kreditkarte", account: "2050" },
  invoice: { label: "Auf Rechnung", account: "2000" },
  private: { label: "Privat bezahlt", account: "2850" },
} as const;

export type PaymentMethod = keyof typeof PAYMENT_METHODS;
export const PAYMENT_KEYS = Object.keys(PAYMENT_METHODS) as [PaymentMethod, ...PaymentMethod[]];

export function isPaymentMethod(value: string): value is PaymentMethod {
  return value in PAYMENT_METHODS;
}
