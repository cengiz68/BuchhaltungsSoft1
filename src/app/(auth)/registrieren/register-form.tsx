"use client";
import { useActionState } from "react";
import { register } from "../actions";
import { SubmitButton } from "@/components/submit-button";

export function RegisterForm() {
  const [state, action] = useActionState(register, undefined);
  return (
    <form action={action} className="space-y-4">
      {state?.error && <p className="error">{state.error}</p>}
      <div>
        <label className="label" htmlFor="name">Ihr Name</label>
        <input className="input" id="name" name="name" autoComplete="name" required />
      </div>
      <div>
        <label className="label" htmlFor="company">Firma</label>
        <input className="input" id="company" name="company" placeholder="Muster GmbH" required />
      </div>
      <div>
        <label className="label" htmlFor="email">E-Mail</label>
        <input className="input" id="email" name="email" type="email" autoComplete="email" required />
      </div>
      <div>
        <label className="label" htmlFor="password">Passwort (mind. 10 Zeichen)</label>
        <input className="input" id="password" name="password" type="password" autoComplete="new-password" minLength={10} required />
      </div>
      <SubmitButton className="btn w-full">Konto erstellen</SubmitButton>
      <p className="text-xs text-slate-500">
        Für die Firma wird automatisch der Schweizer KMU-Kontenrahmen mit MWST-Codes angelegt.
      </p>
    </form>
  );
}
