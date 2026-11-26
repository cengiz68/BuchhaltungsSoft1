import Link from "next/link";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/org";
import { formatChf, parseChf } from "@/lib/accounting/money";
import { formatDate } from "@/lib/format/date";
import { ReceiptExtraction } from "@/lib/ai/schema";
import { CATEGORIES } from "@/lib/ai/categories";
import { uploadDocumentAction } from "./actions";
import { UploadForm } from "./upload-form";
import { StatusBadge } from "./status-badge";

export const metadata = { title: "Belege" };

export default async function DocumentsPage({ params }: PageProps<"/[orgId]/belege">) {
  const { orgId } = await params;
  await requireMembership(orgId);

  const docs = await db.document.findMany({
    where: { organizationId: orgId },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Belege</h1>

      <section className="card space-y-3">
        <div>
          <h2 className="font-medium">Beleg erfassen</h2>
          <p className="text-sm text-slate-600">
            Quittung fotografieren oder Datei hochladen. Die KI erkennt, was gekauft wurde, und schlägt die Buchung vor.
          </p>
        </div>
        <UploadForm action={uploadDocumentAction.bind(null, orgId)} />
        <p className="text-xs text-slate-500">
          Hinweis Datenschutz: Belege werden zur Analyse an den KI-Dienst Anthropic (Claude) übermittelt.
        </p>
      </section>

      <section className="card overflow-x-auto p-0 sm:p-0">
        <table className="table">
          <thead>
            <tr>
              <th>Hochgeladen</th>
              <th>Lieferant</th>
              <th>Kategorie</th>
              <th className="num">Betrag CHF</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {docs.map((d) => {
              const x = d.aiResult ? ReceiptExtraction.safeParse(d.aiResult) : null;
              const data = x?.success ? x.data : null;
              const total = data ? parseChf(data.totalGross) : null;
              return (
                <tr key={d.id}>
                  <td className="whitespace-nowrap">
                    <Link className="text-brand-600 hover:underline" href={`/${orgId}/belege/${d.id}`}>
                      {formatDate(d.createdAt)}
                    </Link>
                  </td>
                  <td>{data?.supplier ?? <span className="text-slate-400">{d.fileName}</span>}</td>
                  <td>{data ? CATEGORIES[data.category].label : ""}</td>
                  <td className="num">{total !== null ? formatChf(total) : ""}</td>
                  <td>
                    <Link href={`/${orgId}/belege/${d.id}`}>
                      <StatusBadge status={d.status} />
                    </Link>
                  </td>
                </tr>
              );
            })}
            {docs.length === 0 && (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">Noch keine Belege.</td>
              </tr>
            )}
          </tbody>
        </table>
      </section>
    </div>
  );
}
