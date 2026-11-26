"use client";
import { useActionState } from "react";
import { createCompany } from "./actions";
import { SubmitButton } from "@/components/submit-button";

export function NewCompanyForm() {
  const [state, action] = useActionState(createCompany, undefined);
  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      {state?.error && <p className="error sm:col-span-3">{state.error}</p>}
      <div>
        <label className="label" htmlFor="name">Firmenname</label>
        <input className="input" id="name" name="name" required />
      </div>
      <div>
        <label className="label" htmlFor="uid">UID / MWST-Nr. (optional)</label>
        <input className="input" id="uid" name="uid" placeholder="CHE-123.456.789 MWST" />
      </div>
      <SubmitButton>Firma anlegen</SubmitButton>
    </form>
  );
}
