# Buchhaltung KI

KI-gestützte Buchhaltung für Schweizer KMU, orientiert an Banana Buchhaltung.

**Stand:** Grundgerüst, Mandanten, Kontenplan, Journal und KI-Belegerkennung.
Als Nächstes: Berichte (Bilanz, Erfolgsrechnung, MWST-Abrechnung, Export).

## Funktionen
- Registrierung / Login (Session-Cookie, Passwort mit bcrypt)
- Mehrere Firmen pro Benutzer, Rollen: Inhaber, Buchhalter, Mitarbeiter, Treuhänder
- Neue Firma erhält automatisch den KMU-Kontenrahmen und MWST-Codes (Banana-Logik: V = Umsatzsteuer, M = Vorsteuer Material/DL, I = Vorsteuer Investitionen/übriger Aufwand)
- Journal im Banana-Stil: Datum, Beleg, Beschreibung, Soll, Haben, Bruttobetrag, MWST-Code
- MWST wird automatisch abgespalten (z. B. 108.10 inkl. 8.1 % → 100.00 Aufwand + 8.10 Vorsteuer)
- Storno per Gegenbuchung (gebuchte Einträge werden nie gelöscht), Audit-Log
- **KI-Belegerkennung**: Foto/PDF hochladen → Claude liest Lieferant, Datum, Beträge, MWST
  und erkennt die Kategorie (z. B. Werkzeug) → Vorschlag mit Konto und MWST-Code →
  Zahlungsart wählen (Bar, Bank, Kreditkarte, Rechnung, Privat) → bestätigen → automatische Buchung
  - Aktivierungsgrenze: Werkzeug ab CHF 1'000 netto auf 1540 statt Aufwand 6100
  - Mehrere MWST-Sätze auf einem Beleg (z. B. 2.6 % + 8.1 %) ergeben mehrere Buchungen
  - Lernt pro Lieferant aus Korrekturen
  - Warnungen: Duplikate, Summen- und MWST-Abweichungen, Fremdwährung
- Kontenplan mit Salden, Kennzahlen (Aktiven, Passiven, Aufwand, Ertrag, Gewinn), Kontoauszug

## Technik
Next.js 16 (App Router), TypeScript, Tailwind, PostgreSQL, Prisma 7, Vitest.
Beträge werden als Ganzzahlen in Rappen gespeichert.

## Starten
```bash
cp .env.example .env          # DATABASE_URL und ANTHROPIC_API_KEY setzen (oder AI_MOCK=1)
npm install
npx prisma migrate deploy
npx prisma generate
npm run dev                   # http://localhost:3000
```

## Tests
```bash
npm test
```

## Struktur
- `src/lib/accounting/` – reine Buchungslogik (Beträge, MWST, Buchungszeilen, Salden, Kontenrahmen) + Tests
- `src/lib/ai/` – KI-Belegerkennung: Schema, Claude-Aufruf, Regel-Schicht (Kategorie → Konto), Prüfungen + Tests
- `src/lib/documents.ts` – Belege speichern, analysieren, bestätigen und buchen
- `src/lib/storage.ts` – Dateispeicher (lokal, später S3)
- `src/lib/journal.ts` – Buchen und Stornieren (Transaktionen)
- `src/lib/org.ts` – Mandantenprüfung, Rollen, Firma anlegen
- `src/lib/auth.ts` – Sessions
- `src/app/[orgId]/belege`, `src/app/[orgId]/journal`, `src/app/[orgId]/konten` – Oberfläche
- `prisma/schema.prisma` – Datenmodell
