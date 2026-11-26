"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { canPost, requireMembership } from "@/lib/org";

export type AccountFormState = { error?: string; savedAt?: number } | undefined;

const schema = z.object({
  number: z.string().trim().regex(/^\d{3,6}$/, "Kontonummer: 3 bis 6 Ziffern."),
  name: z.string().trim().min(1, "Bitte Bezeichnung angeben.").max(120),
  type: z.enum(["ASSET", "LIABILITY", "EXPENSE", "REVENUE"]),
  group: z.string().trim().min(1, "Bitte Gruppe angeben.").max(80),
});

export async function createAccountAction(
  orgId: string,
  _: AccountFormState,
  formData: FormData,
): Promise<AccountFormState> {
  const { user, role } = await requireMembership(orgId);
  if (!canPost(role)) return { error: "Keine Berechtigung." };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const exists = await db.account.findUnique({
    where: { organizationId_number: { organizationId: orgId, number: parsed.data.number } },
  });
  if (exists) return { error: `Konto ${parsed.data.number} existiert bereits.` };

  const account = await db.account.create({ data: { ...parsed.data, organizationId: orgId } });
  await db.auditLog.create({
    data: { organizationId: orgId, userId: user.id, action: "account.create", targetId: account.id },
  });
  revalidatePath(`/${orgId}`, "layout");
  return { savedAt: Date.now() };
}
