import type { DocumentStatus } from "@/generated/prisma/client";

const STYLES: Record<DocumentStatus, [string, string]> = {
  UPLOADED: ["Hochgeladen", "bg-slate-100 text-slate-700"],
  ANALYZING: ["KI analysiert…", "bg-amber-100 text-amber-800"],
  ANALYZED: ["Zu bestätigen", "bg-blue-100 text-blue-800"],
  FAILED: ["Fehler", "bg-red-100 text-red-700"],
  BOOKED: ["Gebucht", "bg-green-100 text-green-800"],
  REJECTED: ["Verworfen", "bg-slate-100 text-slate-500"],
};

export function StatusBadge({ status }: { status: DocumentStatus }) {
  const [label, cls] = STYLES[status];
  return <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>{label}</span>;
}
