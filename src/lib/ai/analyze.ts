import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { CATEGORIES } from "./categories";
import { ReceiptExtraction } from "./schema";

export const AI_MODEL = "claude-opus-5-5";

export class AnalysisError extends Error {}

const categoryList = Object.entries(CATEGORIES)
  .map(([key, c]) => `- ${key}: ${c.label}`)
  .join("\n");

// Fester System-Prompt (ohne variable Teile, damit er gecacht werden kann).
const SYSTEM_PROMPT = `Du liest Belege (Quittungen, Kassenzettel, Rechnungen) von Schweizer KMU aus und ordnest sie einer Buchhaltungskategorie zu.

Regeln:
- Beträge immer als Text mit Punkt und zwei Nachkommastellen, ohne Tausendertrennzeichen, z. B. "1234.50".
- Datum im Format YYYY-MM-DD. Schweizer Belege schreiben Daten meist als TT.MM.JJJJ.
- Schweizer MWST-Sätze: 8.1 % (Normalsatz), 2.6 % (Lebensmittel, Bücher, Medikamente), 3.8 % (Beherbergung). Ältere Belege (vor 2024) können 7.7 / 2.5 / 3.7 % zeigen; ordne sie dem entsprechenden aktuellen Satz zu.
- Gib pro MWST-Satz eine Zeile mit Bruttobetrag (inkl. MWST) und MWST-Betrag an. Ist keine MWST ausgewiesen, lass vatLines leer.
- Zahlungsart: Bar/Barzahlung/Rückgeld → cash; Debitkarte, Maestro, PostFinance Card, TWINT, Überweisung → bank; Kreditkarte (Visa, Mastercard, Amex, ausser Debit) → card; Rechnung mit Zahlungsfrist oder QR-Einzahlungsschein → invoice; sonst unknown.
- Wähle die Kategorie nach dem, was gekauft wurde (z. B. Bohrmaschine, Schraubenzieher, Säge → werkzeug; Benzin/Diesel → treibstoff; Restaurant → verpflegung_reise).
- description: kurze Buchungsbeschreibung auf Deutsch (max. 60 Zeichen), z. B. "Bohrmaschine Makita".
- reasoning: ein kurzer Satz auf Deutsch.
- Erfinde nichts. Wenn etwas nicht lesbar ist, gib eine leere Zeichenkette bzw. null zurück und setze categoryConfidence tiefer.

Kategorien:
${categoryList}`;

// Für Tests und Entwicklung ohne API-Schlüssel (AI_MOCK=1).
const MOCK_RESULT: ReceiptExtraction = {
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
  reasoning: "Eine Bohrmaschine ist ein Werkzeug für den Betrieb.",
  paymentHint: "cash",
};

/** Analysiert einen Beleg mit Claude und liefert die strukturierten Daten. */
export async function analyzeReceipt(file: Buffer, mimeType: string) {
  if (process.env.AI_MOCK === "1") {
    return { extraction: MOCK_RESULT, model: "mock" };
  }

  const data = file.toString("base64");
  const fileBlock: Anthropic.Beta.BetaContentBlockParam =
    mimeType === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data } }
      : { type: "image", source: { type: "base64", media_type: "image/jpeg", data } };

  const client = new Anthropic();
  let response;
  try {
    response = await client.beta.messages.parse({
      model: AI_MODEL,
      max_tokens: 8000,
      // Wird eine Anfrage vom Sicherheitsfilter abgelehnt, übernimmt automatisch ein anderes Modell.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low", format: betaZodOutputFormat(ReceiptExtraction) },
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content: [fileBlock, { type: "text", text: "Lies diesen Beleg aus." }] }],
    });
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) {
      throw new AnalysisError("KI nicht verfügbar: API-Schlüssel fehlt oder ist ungültig.");
    }
    if (e instanceof Anthropic.RateLimitError) {
      throw new AnalysisError("KI ist gerade ausgelastet. Bitte später erneut versuchen.");
    }
    if (e instanceof Anthropic.BadRequestError) {
      throw new AnalysisError("Der Beleg konnte nicht verarbeitet werden (ungültige Datei?).");
    }
    if (e instanceof Anthropic.APIError || e instanceof Anthropic.APIConnectionError) {
      throw new AnalysisError("KI-Dienst nicht erreichbar. Bitte später erneut versuchen.");
    }
    throw e;
  }

  if (response.stop_reason === "refusal") {
    throw new AnalysisError("Die KI konnte diesen Beleg nicht verarbeiten.");
  }
  if (response.stop_reason === "max_tokens" || !response.parsed_output) {
    throw new AnalysisError("Die KI-Antwort war unvollständig. Bitte erneut versuchen.");
  }
  return { extraction: response.parsed_output, model: response.model };
}
