"use client";
import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import type { AccountFormState } from "./actions";

export function AccountForm({
  action,
  groups,
}: {
  action: (s: AccountFormState, f: FormData) => Promise<AccountFormState>;
  groups: string[];
}) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    <form key={state?.savedAt ?? 0} action={formAction} className="grid gap-3 sm:grid-cols-[7rem_1fr_10rem_1fr_auto] sm:items-end">
      {state?.error && <p className="error sm:col-span-5">{state.error}</p>}
      <div>
        <label className="label" htmlFor="number">Nummer</label>
        <input className="input" id="number" name="number" inputMode="numeric" required placeholder="6110" />
      </div>
      <div>
        <label className="label" htmlFor="name">Bezeichnung</label>
        <input className="input" id="name" name="name" required />
      </div>
      <div>
        <label className="label" htmlFor="type">Art</label>
        <select className="input" id="type" name="type" defaultValue="EXPENSE">
          <option value="ASSET">Aktiven</option>
          <option value="LIABILITY">Passiven</option>
          <option value="EXPENSE">Aufwand</option>
          <option value="REVENUE">Ertrag</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="group">Gruppe</label>
        <input className="input" id="group" name="group" list="account-groups" required />
        <datalist id="account-groups">
          {groups.map((g) => <option key={g} value={g} />)}
        </datalist>
      </div>
      <SubmitButton>Hinzufügen</SubmitButton>
    </form>
  );
}
