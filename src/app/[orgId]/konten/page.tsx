import Link from "next/link";
import { db } from "@/lib/db";
import { getBalances } from "@/lib/ledger";
import { canPost, requireMembership } from "@/lib/org";
import { formatChf } from "@/lib/accounting/money";
import { displayBalance, summarize } from "@/lib/accounting/balances";
import { createAccountAction } from "./actions";
import { AccountForm } from "./account-form";

export const metadata = { title: "Kontenplan" };

const TYPE_LABELS = { ASSET: "Aktiven", LIABILITY: "Passiven", EXPENSE: "Aufwand", REVENUE: "Ertrag" } as const;

export default async function AccountsPage({ params }: PageProps<"/[orgId]/konten">) {
  const { orgId } = await params;
  const { role } = await requireMembership(orgId);

  const [accounts, balances] = await Promise.all([
    db.account.findMany({ where: { organizationId: orgId }, orderBy: { number: "asc" } }),
    getBalances(orgId),
  ]);
  const totals = summarize(balances, new Map(accounts.map((a) => [a.id, a.type])));
  const groups = [...new Set(accounts.map((a) => a.group))];

  const tiles = [
    { label: "Aktiven", value: totals.assets },
    { label: "Passiven", value: totals.liabilities },
    { label: "Aufwand", value: totals.expense },
    { label: "Ertrag", value: totals.revenue },
    { label: totals.profit >= 0 ? "Gewinn" : "Verlust", value: totals.profit },
  ];

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Kontenplan</h1>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="card p-3 sm:p-4">
            <p className="text-xs text-slate-500">{t.label}</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">{formatChf(t.value)}</p>
          </div>
        ))}
      </section>

      <section className="card overflow-x-auto p-0 sm:p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Konto</th>
              <th>Bezeichnung</th>
              <th>Art</th>
              <th className="num">Saldo CHF</th>
            </tr>
          </thead>
          <tbody>
            {groups.map((group) => (
              <GroupRows
                key={group}
                group={group}
                rows={accounts
                  .filter((a) => a.group === group)
                  .map((a) => ({
                    ...a,
                    balance: displayBalance(balances.get(a.id) ?? 0, a.type),
                  }))}
                orgId={orgId}
              />
            ))}
          </tbody>
        </table>
      </section>

      {canPost(role) && (
        <section className="card">
          <h2 className="mb-3 font-medium">Konto hinzufügen</h2>
          <AccountForm action={createAccountAction.bind(null, orgId)} groups={groups} />
        </section>
      )}
    </div>
  );
}

function GroupRows({
  group,
  rows,
  orgId,
}: {
  group: string;
  rows: { id: string; number: string; name: string; type: keyof typeof TYPE_LABELS; balance: number }[];
  orgId: string;
}) {
  return (
    <>
      <tr>
        <td colSpan={4} className="bg-slate-50 text-xs font-semibold text-slate-600">{group}</td>
      </tr>
      {rows.map((a) => (
        <tr key={a.id}>
          <td>
            <Link className="text-brand-600 hover:underline" href={`/${orgId}/konten/${a.number}`}>
              {a.number}
            </Link>
          </td>
          <td>{a.name}</td>
          <td className="text-slate-500">{TYPE_LABELS[a.type]}</td>
          <td className="num">{a.balance === 0 ? "" : formatChf(a.balance)}</td>
        </tr>
      ))}
    </>
  );
}
