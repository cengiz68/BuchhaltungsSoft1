"use client";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { formatChf, parseChf } from "@/lib/accounting/money";
import { vatFromGross } from "@/lib/accounting/vat";
import { todayIso } from "@/lib/format/date";
import type { EntryFormState } from "./actions";

export type AccountOption = { id: string; number: string; name: string; group: string };
export type VatOption = {
  id: string;
  code: string;
  description: string;
  rate: number;
  accountNumber: string;
};

type Props = {
  action: (state: EntryFormState, formData: FormData) => Promise<EntryFormState>;
  accounts: AccountOption[];
  vatCodes: VatOption[];
};

function AccountSelect({ name, label, accounts }: { name: string; label: string; accounts: AccountOption[] }) {
  const groups = new Map<string, AccountOption[]>();
  for (const a of accounts) groups.set(a.group, [...(groups.get(a.group) ?? []), a]);
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <select className="input" id={name} name={name} required defaultValue="">
        <option value="" disabled>Konto wählen…</option>
        {[...groups].map(([group, list]) => (
          <optgroup key={group} label={group}>
            {list.map((a) => (
              <option key={a.id} value={a.id}>
                {a.number} {a.name}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </div>
  );
}

export function EntryForm({ action, accounts, vatCodes }: Props) {
  const [state, formAction] = useActionState(action, undefined);
  return (
    // key: Formular nach erfolgreichem Speichern zurücksetzen
    <EntryFormFields
      key={state?.savedAt ?? 0}
      state={state}
      formAction={formAction}
      accounts={accounts}
      vatCodes={vatCodes}
    />
  );
}

function EntryFormFields({
  state,
  formAction,
  accounts,
  vatCodes,
}: {
  state: EntryFormState;
  formAction: (formData: FormData) => void;
  accounts: AccountOption[];
  vatCodes: VatOption[];
}) {
  const [amount, setAmount] = useState("");
  const [vatCodeId, setVatCodeId] = useState("");

  const gross = parseChf(amount);
  const vat = vatCodes.find((v) => v.id === vatCodeId);
  const vatAmount = gross && vat ? vatFromGross(gross, vat.rate) : 0;

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-6">
      {state?.error && <p className="error sm:col-span-6">{state.error}</p>}
      {state?.savedAt && <p className="text-sm text-green-700 sm:col-span-6">Buchung gespeichert.</p>}

      <div>
        <label className="label" htmlFor="date">Datum</label>
        <input className="input" id="date" name="date" type="date" required defaultValue={state?.lastDate ?? todayIso()} />
      </div>
      <div>
        <label className="label" htmlFor="docNumber">Beleg</label>
        <input className="input" id="docNumber" name="docNumber" placeholder="z. B. 2026-001" />
      </div>
      <div className="sm:col-span-4">
        <label className="label" htmlFor="description">Beschreibung</label>
        <input className="input" id="description" name="description" required placeholder="z. B. Bohrmaschine Makita" />
      </div>

      <div className="sm:col-span-2">
        <AccountSelect name="debitAccountId" label="Soll" accounts={accounts} />
      </div>
      <div className="sm:col-span-2">
        <AccountSelect name="creditAccountId" label="Haben" accounts={accounts} />
      </div>
      <div>
        <label className="label" htmlFor="amount">Betrag CHF (brutto)</label>
        <input
          className="input text-right"
          id="amount"
          name="amount"
          inputMode="decimal"
          required
          placeholder="0.00"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </div>
      <div>
        <label className="label" htmlFor="vatCodeId">MWST-Code</label>
        <select
          className="input"
          id="vatCodeId"
          name="vatCodeId"
          value={vatCodeId}
          onChange={(e) => setVatCodeId(e.target.value)}
        >
          <option value="">ohne MWST</option>
          {vatCodes.map((v) => (
            <option key={v.id} value={v.id} title={v.description}>
              {v.code} – {v.description}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-6">
        <p className="text-xs text-slate-500">
          {vat && gross
            ? `Davon MWST CHF ${formatChf(vatAmount)} (${vat.code}) → Konto ${vat.accountNumber}, netto CHF ${formatChf(gross - vatAmount)}`
            : "Betrag inkl. MWST erfassen; die MWST wird automatisch abgespalten."}
        </p>
        <SubmitButton>Buchen</SubmitButton>
      </div>
    </form>
  );
}
