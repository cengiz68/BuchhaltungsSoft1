"use client";
import { useTransition } from "react";

export function ReverseButton({ action }: { action: () => Promise<void> }) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      className="btn-secondary px-2 py-1 text-xs"
      disabled={pending}
      onClick={() => {
        if (confirm("Buchung stornieren? Es wird eine Gegenbuchung erstellt.")) {
          startTransition(() => action());
        }
      }}
    >
      {pending ? "…" : "Storno"}
    </button>
  );
}
