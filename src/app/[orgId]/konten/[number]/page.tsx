import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/org";
import { formatChf } from "@/lib/accounting/money";
import { displayBalance } from "@/lib/accounting/balances";
import { formatDate } from "@/lib/format/date";

export default async function AccountStatementPage({ params }: PageProps<"/[orgId]/konten/[number]">) {
  const { orgId, number } = await params;
  await requireMembership(orgId);

  const account = await db.account.findUnique({
    where: { organizationId_number: { organizationId: orgId, number } },
  });
  if (!account) notFound();

  const lines = await db.journalLine.findMany({
    where: { organizationId: orgId, accountId: account.id },
    include: { entry: { select: { date: true, docNumber: true, description: true, createdAt: true } } },
    orderBy: [{ entry: { date: "asc" } }, { entry: { createdAt: "asc" } }],
  });

  const rows: ((typeof lines)[number] & { balance: number })[] = [];
  for (const l of lines) {
    const previous = rows.at(-1)?.balance ?? 0;
    // Laufender Saldo in der natürlichen Richtung des Kontos
    rows.push({ ...l, balance: previous + displayBalance(l.debit - l.credit, account.type) });
  }
  const totalDebit = lines.reduce((s, l) => s + l.debit, 0);
  const totalCredit = lines.reduce((s, l) => s + l.credit, 0);

  return (
    <div className="space-y-4">
      <Link href={`/${orgId}/konten`} className="text-sm text-brand-600 hover:underline">
        ← Kontenplan
      </Link>
      <h1 className="text-xl font-semibold">
        Kontoauszug {account.number} {account.name}
      </h1>
      <section className="card overflow-x-auto p-0 sm:p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Datum</th>
              <th>Beleg</th>
              <th>Beschreibung</th>
              <th className="num">Soll</th>
              <th className="num">Haben</th>
              <th className="num">Saldo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="whitespace-nowrap">{formatDate(r.entry.date)}</td>
                <td>{r.entry.docNumber}</td>
                <td>{r.entry.description}</td>
                <td className="num">{r.debit ? formatChf(r.debit) : ""}</td>
                <td className="num">{r.credit ? formatChf(r.credit) : ""}</td>
                <td className="num">{formatChf(r.balance)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">Keine Bewegungen.</td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr className="font-semibold">
                <td colSpan={3}>Total</td>
                <td className="num">{formatChf(totalDebit)}</td>
                <td className="num">{formatChf(totalCredit)}</td>
                <td className="num">{formatChf(displayBalance(totalDebit - totalCredit, account.type))}</td>
              </tr>
            </tfoot>
          )}
        </table>
      </section>
    </div>
  );
}
