"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { canPost, requireMembership } from "@/lib/org";
import { createEntry, JournalError, reverseEntry } from "@/lib/journal";
import { parseChf } from "@/lib/accounting/money";
import { parseIsoDate } from "@/lib/format/date";

export type EntryFormState = { error?: string; savedAt?: number; lastDate?: string } | undefined;

const schema = z.object({
  date: z.string(),
  docNumber: z.string().trim().max(50),
  description: z.string().trim().min(1, "Bitte Beschreibung angeben.").max(200),
  debitAccountId: z.string().min(1, "Bitte Sollkonto wählen."),
  creditAccountId: z.string().min(1, "Bitte Habenkonto wählen."),
  amount: z.string(),
  vatCodeId: z.string(),
});

export async function createEntryAction(
  orgId: string,
  _: EntryFormState,
  formData: FormData,
): Promise<EntryFormState> {
  const { user, role } = await requireMembership(orgId);
  if (!canPost(role)) return { error: "Keine Berechtigung zum Buchen." };

  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const date = parseIsoDate(d.date);
  if (!date) return { error: "Ungültiges Datum." };
  const amount = parseChf(d.amount);
  if (amount === null || amount === 0) return { error: "Ungültiger Betrag (z. B. 108.10)." };

  try {
    await createEntry(orgId, user.id, {
      date,
      docNumber: d.docNumber || null,
      description: d.description,
      debitAccountId: d.debitAccountId,
      creditAccountId: d.creditAccountId,
      amount,
      vatCodeId: d.vatCodeId || null,
    });
  } catch (e) {
    if (e instanceof JournalError) return { error: e.message };
    throw e;
  }
  revalidatePath(`/${orgId}`, "layout");
  return { savedAt: Date.now(), lastDate: d.date };
}

export async function reverseEntryAction(orgId: string, entryId: string) {
  const { user, role } = await requireMembership(orgId);
  if (!canPost(role)) throw new Error("Keine Berechtigung zum Stornieren.");
  await reverseEntry(orgId, user.id, entryId);
  revalidatePath(`/${orgId}`, "layout");
}
