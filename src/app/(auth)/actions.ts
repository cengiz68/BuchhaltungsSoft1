"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { createOrganization } from "@/lib/org";

export type FormState = { error?: string } | undefined;

const registerSchema = z.object({
  name: z.string().trim().min(1, "Bitte Namen angeben."),
  email: z.email("Bitte gültige E-Mail angeben.").transform((e) => e.toLowerCase()),
  password: z.string().min(10, "Das Passwort muss mindestens 10 Zeichen haben."),
  company: z.string().trim().min(1, "Bitte Firmennamen angeben."),
});

export async function register(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, email, password, company } = parsed.data;

  if (await db.user.findUnique({ where: { email } })) {
    return { error: "Diese E-Mail ist bereits registriert." };
  }
  const user = await db.user.create({
    data: { name, email, passwordHash: await hashPassword(password) },
  });
  const org = await createOrganization(user.id, company);
  await createSession(user.id);
  redirect(`/${org.id}/journal`);
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "E-Mail oder Passwort ist falsch." };
  }
  await createSession(user.id);
  redirect("/firmen");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
