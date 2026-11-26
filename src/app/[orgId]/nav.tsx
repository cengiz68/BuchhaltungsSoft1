"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function OrgNav({ orgId }: { orgId: string }) {
  const pathname = usePathname();
  const items = [
    { href: `/${orgId}/belege`, label: "Belege" },
    { href: `/${orgId}/journal`, label: "Journal" },
    { href: `/${orgId}/konten`, label: "Kontenplan" },
  ];
  return (
    <nav className="flex gap-1">
      {items.map((i) => {
        const active = pathname.startsWith(i.href);
        return (
          <Link
            key={i.href}
            href={i.href}
            className={`rounded-md px-3 py-1.5 text-sm ${
              active ? "bg-brand-50 font-medium text-brand-700" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </nav>
  );
}
