"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Lädt die Seite alle 2 Sekunden neu, solange die KI analysiert. */
export function AutoRefresh() {
  const router = useRouter();
  useEffect(() => {
    const t = setInterval(() => router.refresh(), 2000);
    return () => clearInterval(t);
  }, [router]);
  return null;
}
