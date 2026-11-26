"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createOrganization } from "@/lib/org";

export type FormState = { error?: string } | undefined;

const schema = z.object({
  name: z.string().trim().min(1, "Bitte Firmennamen angeben."),
  uid: z.string().trim().optional(),
});

export async function createCompany(_: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const org = await createOrganization(user.id, parsed.data.name, parsed.data.uid);
  redirect(`/${org.id}/journal`);
}
