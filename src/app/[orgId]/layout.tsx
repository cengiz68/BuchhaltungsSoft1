import Link from "next/link";
import { requireMembership, ROLE_LABELS } from "@/lib/org";
import { logout } from "@/app/(auth)/actions";
import { OrgNav } from "./nav";

export default async function OrgLayout({ children, params }: LayoutProps<"/[orgId]">) {
  const { orgId } = await params;
  const { org, role, user } = await requireMembership(orgId);

  return (
    <>
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
          <Link href="/firmen" className="font-semibold text-brand-700" title="Firma wechseln">
            {org.name}
          </Link>
          <OrgNav orgId={org.id} />
          <div className="ml-auto flex items-center gap-3 text-sm text-slate-500">
            <span>
              {user.name} · {ROLE_LABELS[role]}
            </span>
            <form action={logout}>
              <button className="btn-secondary">Abmelden</button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">{children}</main>
    </>
  );
}
