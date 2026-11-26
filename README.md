# Buchhaltung KI

KI-gestützte Buchhaltung für Schweizer KMU, orientiert an Banana Buchhaltung.

**Stand: Phase 0 + 1** – Grundgerüst, Mandanten, Kontenplan, Journal.
Als Nächstes: Berichte (Phase 2), Beleg-Upload (Phase 3), KI-Belegerkennung (Phase 4/5).

## Funktionen
- Registrierung / Login (Session-Cookie, Passwort mit bcrypt)
- Mehrere Firmen pro Benutzer, Rollen: Inhaber, Buchhalter, Mitarbeiter, Treuhänder
- Neue Firma erhält automatisch den KMU-Kontenrahmen und MWST-Codes (Banana-Logik: V = Umsatzsteuer, M = Vorsteuer Material/DL, I = Vorsteuer Investitionen/übriger Aufwand)
- Journal im Banana-Stil: Datum, Beleg, Beschreibung, Soll, Haben, Bruttobetrag, MWST-Code
- MWST wird automatisch abgespalten (z. B. 108.10 inkl. 8.1 % → 100.00 Aufwand + 8.10 Vorsteuer)
- Storno per Gegenbuchung (gebuchte Einträge werden nie gelöscht), Audit-Log
- Kontenplan mit Salden, Kennzahlen (Aktiven, Passiven, Aufwand, Ertrag, Gewinn), Kontoauszug

## Technik
Next.js 16 (App Router), TypeScript, Tailwind, PostgreSQL, Prisma 7, Vitest.
Beträge werden als Ganzzahlen in Rappen gespeichert.

## Starten
```bash
cp .env.example .env          # DATABASE_URL anpassen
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
- `src/lib/journal.ts` – Buchen und Stornieren (Transaktionen)
- `src/lib/org.ts` – Mandantenprüfung, Rollen, Firma anlegen
- `src/lib/auth.ts` – Sessions
- `src/app/[orgId]/journal`, `src/app/[orgId]/konten` – Oberfläche
- `prisma/schema.prisma` – Datenmodell
