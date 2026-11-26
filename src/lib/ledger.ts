import "server-only";
import { db } from "./db";

/** Saldo (Soll − Haben) pro Konto-ID einer Firma. */
export async function getBalances(organizationId: string) {
  const sums = await db.journalLine.groupBy({
    by: ["accountId"],
    where: { organizationId },
    _sum: { debit: true, credit: true },
  });
  return new Map(sums.map((s) => [s.accountId, (s._sum.debit ?? 0) - (s._sum.credit ?? 0)]));
}
