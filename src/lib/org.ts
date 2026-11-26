import "server-only";
import { notFound } from "next/navigation";
import { cache } from "react";
import type { Role } from "@/generated/prisma/client";
import { requireUser } from "./auth";
import { db } from "./db";
import { KMU_ACCOUNTS, KMU_VAT_CODES } from "./accounting/kmu-kontenrahmen";

/**
 * Prüft, ob der angemeldete Benutzer Mitglied der Firma ist.
 * Jeder Datenzugriff auf eine Firma muss hier durch (Mandantentrennung).
 */
export const requireMembership = cache(async (organizationId: string) => {
  const user = await requireUser();
  const membership = await db.membership.findUnique({
    where: { userId_organizationId: { userId: user.id, organizationId } },
    include: { organization: true },
  });
  if (!membership) notFound();
  return { user, role: membership.role, org: membership.organization };
});

const POSTING_ROLES: Role[] = ["OWNER", "ACCOUNTANT", "TRUSTEE"];

/** Darf buchen und Konten verwalten. Mitarbeiter dürfen später nur Belege erfassen. */
export function canPost(role: Role) {
  return POSTING_ROLES.includes(role);
}

export const ROLE_LABELS: Record<Role, string> = {
  OWNER: "Inhaber",
  ACCOUNTANT: "Buchhalter",
  EMPLOYEE: "Mitarbeiter",
  TRUSTEE: "Treuhänder",
};

/** Legt eine Firma mit KMU-Kontenrahmen und MWST-Codes an; der Benutzer wird Inhaber. */
export async function createOrganization(userId: string, name: string, uid?: string) {
  return db.$transaction(async (tx) => {
    const org = await tx.organization.create({
      data: {
        name,
        uid: uid || null,
        memberships: { create: { userId, role: "OWNER" } },
      },
    });
    await tx.account.createMany({
      data: KMU_ACCOUNTS.map((a) => ({ ...a, organizationId: org.id })),
    });
    const accounts = await tx.account.findMany({
      where: { organizationId: org.id },
      select: { id: true, number: true },
    });
    const idByNumber = new Map(accounts.map((a) => [a.number, a.id]));
    await tx.vatCode.createMany({
      data: KMU_VAT_CODES.map(({ accountNumber, ...v }) => ({
        ...v,
        organizationId: org.id,
        accountId: idByNumber.get(accountNumber)!,
      })),
    });
    await tx.auditLog.create({
      data: { organizationId: org.id, userId, action: "organization.create" },
    });
    return org;
  });
}
