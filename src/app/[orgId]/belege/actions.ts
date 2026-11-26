"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { canPost, requireMembership } from "@/lib/org";
import {
  confirmDocument,
  markForReanalysis,
  rejectDocument,
  runAnalysis,
  storeDocument,
} from "@/lib/documents";
import { JournalError } from "@/lib/journal";
import { UploadError } from "@/lib/storage";
import { parseChf } from "@/lib/accounting/money";
import { parseIsoDate } from "@/lib/format/date";
import { CATEGORY_KEYS, PAYMENT_KEYS } from "@/lib/ai/categories";

export type UploadState = { error?: string } | undefined;

/** Beleg hochladen (alle Rollen, auch Mitarbeiter) und KI-Analyse im Hintergrund starten. */
export async function uploadDocumentAction(
  orgId: string,
  _: UploadState,
  formData: FormData,
): Promise<UploadState> {
  const { user } = await requireMembership(orgId);
  // Zwei Eingabefelder (Kamera / Datei): das gefüllte verwenden
  const file = formData.getAll("file").find((f): f is File => f instanceof File && f.size > 0);
  if (!file) return { error: "Bitte ein Foto oder eine PDF-Datei wählen." };

  let docId: string;
  try {
    const doc = await storeDocument(orgId, user.id, {
      name: file.name,
      type: file.type,
      bytes: Buffer.from(await file.arrayBuffer()),
    });
    docId = doc.id;
  } catch (e) {
    if (e instanceof UploadError) return { error: e.message };
    throw e;
  }
  after(() => runAnalysis(docId));
  revalidatePath(`/${orgId}/belege`);
  redirect(`/${orgId}/belege/${docId}`);
}

export async function retryAnalysisAction(orgId: string, docId: string) {
  await requireMembership(orgId);
  if (await markForReanalysis(orgId, docId)) after(() => runAnalysis(docId));
  revalidatePath(`/${orgId}/belege`, "layout");
}

export async function rejectDocumentAction(orgId: string, docId: string) {
  const { user, role } = await requireMembership(orgId);
  if (!canPost(role)) throw new Error("Keine Berechtigung.");
  await rejectDocument(orgId, user.id, docId);
  revalidatePath(`/${orgId}/belege`, "layout");
}

export type ConfirmState = { error?: string } | undefined;

const confirmSchema = z.object({
  date: z.string(),
  docNumber: z.string().trim().max(50),
  description: z.string().trim().min(1, "Bitte Beschreibung angeben.").max(180),
  category: z.enum(CATEGORY_KEYS, "Bitte Kategorie wählen."),
  debitAccount: z.string().min(1, "Bitte Konto wählen."),
  payment: z.enum(PAYMENT_KEYS, "Bitte Zahlungsart wählen (Bar, Bank, …)."),
  lines: z.string(),
});

const linesSchema = z
  .array(z.object({ rate: z.union([z.literal(810), z.literal(260), z.literal(380), z.literal(0)]), gross: z.string() }))
  .min(1);

export async function confirmDocumentAction(
  orgId: string,
  docId: string,
  _: ConfirmState,
  formData: FormData,
): Promise<ConfirmState> {
  const { user, role } = await requireMembership(orgId);
  if (!canPost(role)) return { error: "Keine Berechtigung zum Buchen." };

  const parsed = confirmSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const date = parseIsoDate(d.date);
  if (!date) return { error: "Ungültiges Datum." };

  let rawLines;
  try {
    rawLines = linesSchema.parse(JSON.parse(d.lines));
  } catch {
    return { error: "Ungültige Beträge." };
  }
  const lines = [];
  for (const l of rawLines) {
    const gross = parseChf(l.gross);
    if (gross === null) return { error: `Ungültiger Betrag: ${l.gross}` };
    lines.push({ rate: l.rate, gross });
  }

  try {
    await confirmDocument(orgId, user.id, docId, {
      date,
      docNumber: d.docNumber || null,
      description: d.description,
      category: d.category,
      debitAccountNumber: d.debitAccount,
      payment: d.payment,
      lines,
    });
  } catch (e) {
    if (e instanceof JournalError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/${orgId}`, "layout");
  redirect(`/${orgId}/belege/${docId}`);
}
