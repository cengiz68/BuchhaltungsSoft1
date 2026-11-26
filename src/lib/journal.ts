import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { buildPostings, reversePostings } from "./accounting/postings";
import { vatFromGross } from "./accounting/vat";

export type NewEntry = {
  date: Date;
  docNumber: string | null;
  description: string;
  debitAccountId: string;
  creditAccountId: string;
  amount: number; // brutto in Rappen
  vatCodeId: string | null;
  documentId?: string | null; // verknüpfter Beleg
};

type Tx = Prisma.TransactionClient;

export class JournalError extends Error {}

/** Erstellt eine Buchung inkl. abgeleiteter Kontobewegungen und Audit-Eintrag. */
export async function createEntry(organizationId: string, userId: string, input: NewEntry) {
  return db.$transaction((tx) => createEntryInTx(tx, organizationId, userId, input));
}

/** Wie createEntry, aber innerhalb einer bestehenden Transaktion (z. B. Beleg buchen). */
export async function createEntryInTx(tx: Tx, organizationId: string, userId: string, input: NewEntry) {
  const accounts = await tx.account.findMany({
    where: {
      organizationId,
      active: true,
      id: { in: [input.debitAccountId, input.creditAccountId] },
    },
  });
  const ids = new Set(accounts.map((a) => a.id));
  if (!ids.has(input.debitAccountId) || !ids.has(input.creditAccountId)) {
    throw new JournalError("Unbekanntes oder inaktives Konto.");
  }

  const vatCode = input.vatCodeId
    ? await tx.vatCode.findFirst({ where: { id: input.vatCodeId, organizationId } })
    : null;
  if (input.vatCodeId && !vatCode) throw new JournalError("Unbekannter MWST-Code.");

  let postings;
  try {
    postings = buildPostings({
      debitAccountId: input.debitAccountId,
      creditAccountId: input.creditAccountId,
      amount: input.amount,
      vat: vatCode
        ? { rate: vatCode.rate, kind: vatCode.kind, accountId: vatCode.accountId }
        : null,
    });
  } catch (e) {
    throw new JournalError((e as Error).message);
  }

  const entry = await tx.journalEntry.create({
    data: {
      organizationId,
      date: input.date,
      docNumber: input.docNumber,
      description: input.description,
      debitAccountId: input.debitAccountId,
      creditAccountId: input.creditAccountId,
      amount: input.amount,
      vatCodeId: vatCode?.id ?? null,
      vatAmount: vatCode ? vatFromGross(input.amount, vatCode.rate) : 0,
      documentId: input.documentId ?? null,
      createdById: userId,
      lines: { create: postings.map((p) => ({ ...p, organizationId })) },
    },
  });
  await tx.auditLog.create({
    data: {
      organizationId,
      userId,
      action: "entry.create",
      targetId: entry.id,
      details: { amount: input.amount, description: input.description },
    },
  });
  return entry;
}

/**
 * Storniert eine Buchung durch eine Gegenbuchung. Gebuchtes wird nie gelöscht
 * (Unveränderbarkeit nach OR/GeBüV).
 */
export async function reverseEntry(organizationId: string, userId: string, entryId: string) {
  return db.$transaction(async (tx) => {
    const original = await tx.journalEntry.findFirst({
      where: { id: entryId, organizationId },
      include: { lines: true },
    });
    if (!original) throw new JournalError("Buchung nicht gefunden.");
    if (original.status === "REVERSED") throw new JournalError("Buchung ist bereits storniert.");
    if (original.reversalOfId) throw new JournalError("Eine Stornobuchung kann nicht storniert werden.");

    const reversal = await tx.journalEntry.create({
      data: {
        organizationId,
        date: new Date(new Date().toISOString().slice(0, 10)),
        docNumber: original.docNumber,
        description: `Storno: ${original.description}`,
        debitAccountId: original.creditAccountId,
        creditAccountId: original.debitAccountId,
        amount: original.amount,
        vatCodeId: original.vatCodeId,
        vatAmount: original.vatAmount,
        reversalOfId: original.id,
        createdById: userId,
        lines: {
          create: reversePostings(original.lines).map((p) => ({ ...p, organizationId })),
        },
      },
    });
    await tx.journalEntry.update({ where: { id: original.id }, data: { status: "REVERSED" } });
    // Wurde ein Beleg damit gebucht, kann er nach dem Storno neu bestätigt werden.
    if (original.documentId) {
      const stillBooked = await tx.journalEntry.count({
        where: { documentId: original.documentId, status: "POSTED", reversalOfId: null },
      });
      if (stillBooked === 0) {
        await tx.document.update({
          where: { id: original.documentId },
          data: { status: "ANALYZED", bookedAt: null },
        });
      }
    }
    await tx.auditLog.create({
      data: { organizationId, userId, action: "entry.reverse", targetId: original.id },
    });
    return reversal;
  });
}
