import Link from "next/link";
import { db } from "@/lib/db";
import { canPost, requireMembership } from "@/lib/org";
import { formatChf } from "@/lib/accounting/money";
import { formatDate } from "@/lib/format/date";
import { createEntryAction, reverseEntryAction } from "./actions";
import { EntryForm } from "./entry-form";
import { ReverseButton } from "./reverse-button";

export const metadata = { title: "Journal" };

export default async function JournalPage({ params }: PageProps<"/[orgId]/journal">) {
  const { orgId } = await params;
  const { role } = await requireMembership(orgId);

  const [accounts, vatCodes, entries] = await Promise.all([
    db.account.findMany({
      where: { organizationId: orgId, active: true },
      orderBy: { number: "asc" },
      select: { id: true, number: true, name: true, group: true },
    }),
    db.vatCode.findMany({
      where: { organizationId: orgId },
      orderBy: { code: "asc" },
      include: { account: { select: { number: true } } },
    }),
    db.journalEntry.findMany({
      where: { organizationId: orgId },
      orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      take: 200,
      include: {
        debitAccount: { select: { number: true, name: true } },
        creditAccount: { select: { number: true, name: true } },
        vatCode: { select: { code: true } },
      },
    }),
  ]);

  const mayPost = canPost(role);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Journal</h1>

      {mayPost && (
        <section className="card">
          <h2 className="mb-3 font-medium">Neue Buchung</h2>
          <EntryForm
            action={createEntryAction.bind(null, orgId)}
            accounts={accounts}
            vatCodes={vatCodes.map((v) => ({
              id: v.id,
              code: v.code,
              description: v.description,
              rate: v.rate,
              accountNumber: v.account.number,
            }))}
          />
        </section>
      )}

      <section className="card overflow-x-auto p-0 sm:p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Datum</th>
              <th>Beleg</th>
              <th>Beschreibung</th>
              <th>Soll</th>
              <th>Haben</th>
              <th className="num">Betrag CHF</th>
              <th>MWST</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {entries.map((e) => {
              const reversed = e.status === "REVERSED";
              return (
                <tr key={e.id} className={reversed ? "text-slate-400 line-through" : ""}>
                  <td className="whitespace-nowrap">{formatDate(e.date)}</td>
                  <td>{e.docNumber}</td>
                  <td>
                    {e.description}
                    {e.documentId && (
                      <Link
                        href={`/${orgId}/belege/${e.documentId}`}
                        className="ml-1 no-underline"
                        title="Beleg anzeigen"
                        aria-label="Beleg anzeigen"
                      >
                        📎
                      </Link>
                    )}
                  </td>
                  <td title={e.debitAccount.name}>{e.debitAccount.number}</td>
                  <td title={e.creditAccount.name}>{e.creditAccount.number}</td>
                  <td className="num">{formatChf(e.amount)}</td>
                  <td className="whitespace-nowrap">
                    {e.vatCode && (
                      <>
                        {e.vatCode.code}{" "}
                        <span className="text-xs text-slate-500">{formatChf(e.vatAmount)}</span>
                      </>
                    )}
                  </td>
                  <td className="text-right">
                    {mayPost && !reversed && !e.reversalOfId && (
                      <ReverseButton action={reverseEntryAction.bind(null, orgId, e.id)} />
                    )}
                  </td>
                </tr>
              );
            })}
            {entries.length === 0 && (
              <tr>
                <td colSpan={8} className="py-8 text-center text-slate-500">
                  Noch keine Buchungen.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
