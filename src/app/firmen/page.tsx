import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/org";
import { logout } from "@/app/(auth)/actions";
import { NewCompanyForm } from "./new-company-form";

export const metadata = { title: "Firmen" };

export default async function CompaniesPage() {
  const user = await requireUser();
  const memberships = await db.membership.findMany({
    where: { userId: user.id },
    include: { organization: true },
    orderBy: { organization: { name: "asc" } },
  });

  return (
    <main className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Ihre Firmen</h1>
        <form action={logout}>
          <button className="btn-secondary">Abmelden</button>
        </form>
      </div>

      <ul className="space-y-2">
        {memberships.map((m) => (
          <li key={m.id}>
            <Link
              href={`/${m.organizationId}/journal`}
              className="card flex items-center justify-between hover:border-brand-600"
            >
              <span>
                <span className="font-medium">{m.organization.name}</span>
                {m.organization.uid && (
                  <span className="ml-2 text-sm text-slate-500">{m.organization.uid}</span>
                )}
              </span>
              <span className="text-xs text-slate-500">{ROLE_LABELS[m.role]}</span>
            </Link>
          </li>
        ))}
        {memberships.length === 0 && (
          <li className="text-sm text-slate-500">Noch keine Firma vorhanden.</li>
        )}
      </ul>

      <section className="card">
        <h2 className="mb-3 font-medium">Neue Firma</h2>
        <NewCompanyForm />
      </section>
    </main>
  );
}
