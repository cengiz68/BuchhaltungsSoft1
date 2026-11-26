import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { db } from "./db";
import { createEntryInTx, JournalError } from "./journal";
import { loadFile, prepareUpload, saveFile } from "./storage";
import { analyzeReceipt, AnalysisError } from "./ai/analyze";
import { ReceiptExtraction } from "./ai/schema";
import { buildProposal, supplierKey, vatCodeFor } from "./ai/proposal";
import { checkExtraction } from "./ai/checks";
import { isCategory, PAYMENT_METHODS, type Category, type PaymentMethod } from "./ai/categories";

/** Speichert einen hochgeladenen Beleg. Die Analyse startet der Aufrufer (runAnalysis). */
export async function storeDocument(
  organizationId: string,
  userId: string,
  file: { name: string; type: string; bytes: Buffer },
) {
  const sha256 = createHash("sha256").update(file.bytes).digest("hex");
  const prepared = await prepareUpload(file.bytes, file.type);
  const storagePath = await saveFile(organizationId, `${randomUUID()}.${prepared.ext}`, prepared.bytes);

  const doc = await db.document.create({
    data: {
      organizationId,
      uploadedById: userId,
      fileName: file.name.slice(0, 200) || "beleg",
      mimeType: prepared.mimeType,
      size: prepared.bytes.length,
      sha256,
      storagePath,
      status: "ANALYZING",
    },
  });
  await db.auditLog.create({
    data: { organizationId, userId, action: "document.upload", targetId: doc.id },
  });
  return doc;
}

/** Führt die KI-Analyse aus und speichert Resultat oder Fehler. Wirft nie. */
export async function runAnalysis(documentId: string) {
  const doc = await db.document.findUnique({ where: { id: documentId } });
  if (!doc) return;
  try {
    const bytes = await loadFile(doc.storagePath);
    const { extraction, model } = await analyzeReceipt(bytes, doc.mimeType);
    await db.document.update({
      where: { id: doc.id },
      data: { status: "ANALYZED", aiResult: extraction, aiModel: model, aiError: null },
    });
  } catch (e) {
    const message =
      e instanceof AnalysisError ? e.message : "Unerwarteter Fehler bei der Analyse.";
    if (!(e instanceof AnalysisError)) console.error("Beleganalyse fehlgeschlagen", e);
    await db.document.update({
      where: { id: doc.id },
      data: { status: "FAILED", aiError: message },
    });
  }
}

/** Setzt einen Beleg für eine erneute Analyse zurück. */
export async function markForReanalysis(organizationId: string, documentId: string) {
  const res = await db.document.updateMany({
    where: { id: documentId, organizationId, status: { in: ["FAILED", "ANALYZED"] } },
    data: { status: "ANALYZING", aiError: null },
  });
  return res.count === 1;
}

/** Lädt alles, was die Bestätigungsmaske braucht: Beleg, KI-Resultat, Vorschlag, Warnungen. */
export async function getReview(organizationId: string, documentId: string) {
  const doc = await db.document.findFirst({
    where: { id: documentId, organizationId },
    include: {
      organization: { select: { capitalizationLimit: true } },
      entries: {
        orderBy: { createdAt: "asc" },
        include: {
          debitAccount: { select: { number: true } },
          creditAccount: { select: { number: true } },
          vatCode: { select: { code: true } },
        },
      },
    },
  });
  if (!doc) return null;

  const parsed = doc.aiResult ? ReceiptExtraction.safeParse(doc.aiResult) : null;
  if (!parsed?.success) return { doc, extraction: null, proposal: null, warnings: [] };
  const extraction = parsed.data;

  const rule = await db.categoryRule.findUnique({
    where: {
      organizationId_supplierKey: { organizationId, supplierKey: supplierKey(extraction.supplier) },
    },
    include: { account: { select: { number: true } } },
  });

  const [sameFile, sameContent] = await Promise.all([
    db.document.count({
      where: { organizationId, sha256: doc.sha256, id: { not: doc.id }, status: { not: "REJECTED" } },
    }),
    db.document.count({
      where: {
        organizationId,
        id: { not: doc.id },
        status: "BOOKED",
        AND: [
          { aiResult: { path: ["date"], equals: extraction.date } },
          { aiResult: { path: ["totalGross"], equals: extraction.totalGross } },
          { aiResult: { path: ["supplier"], equals: extraction.supplier } },
        ],
      },
    }),
  ]);

  const proposal = buildProposal({
    extraction,
    capitalizationLimit: doc.organization.capitalizationLimit,
    rule: rule ? { category: rule.category, accountNumber: rule.account.number } : null,
  });
  const warnings = checkExtraction(extraction, {
    sameFile: sameFile > 0,
    sameContent: sameContent > 0,
  });
  return { doc, extraction, proposal, warnings };
}

export type ConfirmInput = {
  date: Date;
  docNumber: string | null;
  description: string;
  category: Category;
  debitAccountNumber: string;
  payment: PaymentMethod;
  lines: { rate: number; gross: number }[]; // Rappen
};

/**
 * Bestätigt den Vorschlag: erstellt pro MWST-Satz eine Buchung, verknüpft sie mit dem Beleg
 * und merkt sich Kategorie und Konto für diesen Lieferanten. Alles in einer Transaktion.
 */
export async function confirmDocument(
  organizationId: string,
  userId: string,
  documentId: string,
  input: ConfirmInput,
) {
  if (!isCategory(input.category)) throw new JournalError("Unbekannte Kategorie.");
  const lines = input.lines.filter((l) => l.gross > 0);
  if (lines.length === 0) throw new JournalError("Der Betrag muss grösser als 0 sein.");

  return db.$transaction(async (tx) => {
    // Status atomar umstellen: verhindert doppeltes Buchen (z. B. Doppelklick).
    const locked = await tx.document.updateMany({
      where: { id: documentId, organizationId, status: "ANALYZED" },
      data: { status: "BOOKED", bookedAt: new Date() },
    });
    if (locked.count !== 1) throw new JournalError("Dieser Beleg kann nicht (mehr) gebucht werden.");

    const doc = await tx.document.findUniqueOrThrow({ where: { id: documentId } });
    const extraction = ReceiptExtraction.parse(doc.aiResult);

    const creditNumber = PAYMENT_METHODS[input.payment].account;
    const accounts = await tx.account.findMany({
      where: { organizationId, number: { in: [input.debitAccountNumber, creditNumber] } },
    });
    const debit = accounts.find((a) => a.number === input.debitAccountNumber);
    const credit = accounts.find((a) => a.number === creditNumber);
    if (!debit) throw new JournalError(`Konto ${input.debitAccountNumber} existiert nicht.`);
    if (!credit) throw new JournalError(`Zahlungskonto ${creditNumber} existiert nicht.`);

    const codes = lines.map((l) => vatCodeFor(debit.number, l.rate)).filter((c): c is string => !!c);
    const vatCodes = await tx.vatCode.findMany({ where: { organizationId, code: { in: codes } } });

    const entries = [];
    for (const line of lines) {
      const code = vatCodeFor(debit.number, line.rate);
      const vatCode = code ? vatCodes.find((v) => v.code === code) : null;
      if (code && !vatCode) throw new JournalError(`MWST-Code ${code} fehlt.`);
      const suffix = lines.length > 1 ? ` (MWST ${line.rate / 100} %)` : "";
      entries.push(
        await createEntryInTx(tx, organizationId, userId, {
          date: input.date,
          docNumber: input.docNumber,
          description: `${input.description}${suffix}`.slice(0, 200),
          debitAccountId: debit.id,
          creditAccountId: credit.id,
          amount: line.gross,
          vatCodeId: vatCode?.id ?? null,
          documentId,
        }),
      );
    }

    // Lernen: Lieferant → Kategorie und Konto
    const key = supplierKey(extraction.supplier);
    if (key) {
      await tx.categoryRule.upsert({
        where: { organizationId_supplierKey: { organizationId, supplierKey: key } },
        create: { organizationId, supplierKey: key, category: input.category, accountId: debit.id },
        update: { category: input.category, accountId: debit.id, uses: { increment: 1 } },
      });
    }

    await tx.auditLog.create({
      data: {
        organizationId,
        userId,
        action: "document.book",
        targetId: documentId,
        details: {
          aiCategory: extraction.category,
          chosenCategory: input.category,
          account: debit.number,
          payment: input.payment,
          entries: entries.map((e) => e.id),
        },
      },
    });
    return entries;
  });
}

/** Verwirft einen Beleg. Die Datei bleibt aufbewahrt (Aufbewahrungspflicht). */
export async function rejectDocument(organizationId: string, userId: string, documentId: string) {
  const res = await db.document.updateMany({
    where: { id: documentId, organizationId, status: { in: ["ANALYZED", "FAILED", "UPLOADED"] } },
    data: { status: "REJECTED" },
  });
  if (res.count !== 1) throw new JournalError("Dieser Beleg kann nicht verworfen werden.");
  await db.auditLog.create({
    data: { organizationId, userId, action: "document.reject", targetId: documentId },
  });
}
