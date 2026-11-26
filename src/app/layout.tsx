import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Buchhaltung KI", template: "%s · Buchhaltung KI" },
  description: "KI-gestützte Buchhaltung für Schweizer KMU",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1d5fd1",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de-CH" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        {/* Alle Seiten lesen die Session (Cookie) und werden daher pro Request gestreamt. */}
        <Suspense fallback={<p className="p-6 text-sm text-slate-500">Laden…</p>}>{children}</Suspense>
      </body>
    </html>
  );
}
