import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/org";
import { loadFile } from "@/lib/storage";

// Liefert die Belegdatei aus – nur für Mitglieder der Firma.
export async function GET(_: Request, ctx: RouteContext<"/[orgId]/belege/[id]/datei">) {
  const { orgId, id } = await ctx.params;
  await requireMembership(orgId);
  const doc = await db.document.findFirst({ where: { id, organizationId: orgId } });
  if (!doc) notFound();
  const bytes = await loadFile(doc.storagePath);
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": doc.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(doc.fileName)}"`,
      "Cache-Control": "private, max-age=3600",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
