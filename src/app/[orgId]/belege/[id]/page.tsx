import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getReview } from "@/lib/documents";
import type { Proposal } from "@/lib/ai/proposal";
import { canPost, requireMembership } from "@/lib/org";
import { formatChf } from "@/lib/accounting/money";
import { formatDate } from "@/lib/format/date";
import { confirmDocumentAction, rejectDocumentAction, retryAnalysisAction } from "../actions";
import { StatusBadge } from "../status-badge";
import { AutoRefresh } from "./auto-refresh";
import { ActionButton } from "./doc-actions";
import { ReviewForm } from "./review-form";

export const metadata = { title: "Beleg" };

export default async function DocumentPage({ params }: PageProps<"/[orgId]/belege/[id]">) {
  const { orgId, id } = await params;
  const { role, org } = await requireMembership(orgId);
  const review = await getReview(orgId, id);
  if (!review) notFound();
  const { doc, extraction, proposal, warnings } = review;
  const mayPost = canPost(role);
  const fileUrl = `/${orgId}/belege/${doc.id}/datei`;

  return (
    <div className="space-y-4">
      <Link href={`/${orgId}/belege`} className="text-sm text-brand-600 hover:underline">← Belege</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-xl font-semibold">{extraction?.supplier || doc.fileName}</h1>
        <StatusBadge status={doc.status} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        {/* Beleg */}
        <section className="card p-2 sm:p-2">
          {doc.mimeType === "application/pdf" ? (
            <object data={fileUrl} type="application/pdf" className="h-[70vh] w-full rounded">
              <a className="text-brand-600 underline" href={fileUrl}>PDF öffnen</a>
            </object>
          ) : (
            <a href={fileUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element -- geschützte Datei, kein Bild-Optimizer */}
              <img src={fileUrl} alt="Beleg" className="max-h-[70vh] w-full rounded object-contain" />
            </a>
          )}
        </section>

        {/* Vorschlag / Status */}
        <section className="card">
          {doc.status === "ANALYZING" && (
            <div className="space-y-2 py-6 text-center" aria-live="polite">
              <AutoRefresh />
              <p className="text-3xl">🤖</p>
              <p className="font-medium">Die KI liest den Beleg…</p>
              <p className="text-sm text-slate-500">Das dauert meist einige Sekunden.</p>
            </div>
          )}

          {doc.status === "FAILED" && (
            <div className="space-y-3">
              <p className="error">{doc.aiError ?? "Die Analyse ist fehlgeschlagen."}</p>
              <div className="flex gap-2">
                <ActionButton action={retryAnalysisAction.bind(null, orgId, doc.id)} label="Erneut analysieren" />
                {mayPost && (
                  <ActionButton
                    action={rejectDocumentAction.bind(null, orgId, doc.id)}
                    label="Verwerfen"
                    confirmText="Beleg verwerfen? Die Datei bleibt archiviert."
                  />
                )}
              </div>
            </div>
          )}

          {doc.status === "ANALYZED" && extraction && proposal && (
            mayPost ? (
              <>
                <ReviewFormLoader
                  orgId={orgId}
                  docId={doc.id}
                  proposal={proposal}
                  confidence={extraction.categoryConfidence}
                  reasoning={extraction.reasoning}
                  supplier={extraction.supplier}
                  warnings={warnings}
                  capitalizationLimit={org.capitalizationLimit}
                />
                <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                  <ActionButton action={retryAnalysisAction.bind(null, orgId, doc.id)} label="Neu analysieren" />
                  <ActionButton
                    action={rejectDocumentAction.bind(null, orgId, doc.id)}
                    label="Verwerfen"
                    confirmText="Beleg verwerfen? Die Datei bleibt archiviert."
                  />
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-600">
                Erkannt: {extraction.description}, CHF {extraction.totalGross}. Wartet auf Bestätigung durch die
                Buchhaltung.
              </p>
            )
          )}

          {doc.status === "BOOKED" && (
            <div className="space-y-3">
              <p className="text-green-700">✓ Gebucht{doc.bookedAt ? ` am ${formatDate(doc.bookedAt)}` : ""}.</p>
              <table className="table">
                <thead>
                  <tr>
                    <th>Datum</th>
                    <th>Beschreibung</th>
                    <th>Soll</th>
                    <th>Haben</th>
                    <th className="num">CHF</th>
                    <th>MWST</th>
                  </tr>
                </thead>
                <tbody>
                  {doc.entries.map((e) => (
                    <tr key={e.id} className={e.status === "REVERSED" ? "text-slate-400 line-through" : ""}>
                      <td>{formatDate(e.date)}</td>
                      <td>{e.description}</td>
                      <td>{e.debitAccount.number}</td>
                      <td>{e.creditAccount.number}</td>
                      <td className="num">{formatChf(e.amount)}</td>
                      <td>{e.vatCode?.code}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <Link href={`/${orgId}/journal`} className="text-sm text-brand-600 hover:underline">
                Zum Journal →
              </Link>
            </div>
          )}

          {doc.status === "REJECTED" && <p className="text-sm text-slate-600">Dieser Beleg wurde verworfen.</p>}
        </section>
      </div>
    </div>
  );
}

async function ReviewFormLoader(props: {
  orgId: string;
  docId: string;
  proposal: Proposal;
  confidence: number;
  reasoning: string;
  supplier: string;
  warnings: string[];
  capitalizationLimit: number;
}) {
  const [accounts, vatCodes] = await Promise.all([
    db.account.findMany({
      where: { organizationId: props.orgId, active: true },
      orderBy: { number: "asc" },
      select: { number: true, name: true, group: true },
    }),
    db.vatCode.findMany({
      where: { organizationId: props.orgId },
      include: { account: { select: { number: true } } },
    }),
  ]);
  return (
    <ReviewForm
      action={confirmDocumentAction.bind(null, props.orgId, props.docId)}
      proposal={props.proposal}
      confidence={props.confidence}
      reasoning={props.reasoning}
      supplier={props.supplier}
      warnings={props.warnings}
      accounts={accounts}
      vatCodes={vatCodes.map((v) => ({ code: v.code, rate: v.rate, kind: v.kind, accountNumber: v.account.number }))}
      capitalizationLimit={props.capitalizationLimit}
    />
  );
}
