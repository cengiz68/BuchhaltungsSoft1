"use client";
import { useActionState, useState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { formatChf, parseChf } from "@/lib/accounting/money";
import { vatFromGross } from "@/lib/accounting/vat";
import { buildPostings } from "@/lib/accounting/postings";
import { CATEGORIES, PAYMENT_METHODS, type Category, type PaymentMethod } from "@/lib/ai/categories";
import { vatCodeFor, type Proposal } from "@/lib/ai/proposal";
import type { ConfirmState } from "../actions";

type AccountOption = { number: string; name: string; group: string };
type VatOption = { code: string; rate: number; kind: "INPUT" | "OUTPUT"; accountNumber: string };

type Props = {
  action: (state: ConfirmState, formData: FormData) => Promise<ConfirmState>;
  proposal: Proposal;
  confidence: number;
  reasoning: string;
  supplier: string;
  warnings: string[];
  accounts: AccountOption[];
  vatCodes: VatOption[];
  capitalizationLimit: number;
};

const RATES = [
  { value: 810, label: "8.1 %" },
  { value: 260, label: "2.6 %" },
  { value: 380, label: "3.8 %" },
  { value: 0, label: "ohne MWST" },
];

export function ReviewForm(p: Props) {
  const [state, formAction] = useActionState(p.action, undefined);
  const [category, setCategory] = useState<Category>(p.proposal.category);
  const [debitAccount, setDebitAccount] = useState(p.proposal.debitAccount);
  const [payment, setPayment] = useState<PaymentMethod | null>(p.proposal.payment);
  const [lines, setLines] = useState(
    p.proposal.lines.map((l) => ({ rate: l.rate, gross: formatChf(l.gross).replace(/’/g, "") })),
  );

  const accountName = (n: string) => p.accounts.find((a) => a.number === n)?.name ?? "";
  const parsedLines = lines.map((l) => ({ rate: l.rate, gross: parseChf(l.gross) }));
  const net = parsedLines.reduce((s, l) => s + (l.gross ?? 0) - vatFromGross(l.gross ?? 0, l.rate), 0);
  const total = parsedLines.reduce((s, l) => s + (l.gross ?? 0), 0);

  // Kategorie gewechselt → Konto neu vorschlagen (inkl. Aktivierungsgrenze)
  function changeCategory(c: Category) {
    setCategory(c);
    const def: { expense: string; asset?: string } = CATEGORIES[c];
    setDebitAccount(def.asset && net >= p.capitalizationLimit ? def.asset : def.expense);
  }

  // Vorschau der Kontobewegungen mit derselben Logik wie beim Buchen
  const creditAccount = payment ? PAYMENT_METHODS[payment].account : null;
  const preview = creditAccount
    ? parsedLines.flatMap((l) => {
        if (!l.gross || debitAccount === creditAccount) return [];
        const code = vatCodeFor(debitAccount, l.rate);
        const vat = p.vatCodes.find((v) => v.code === code);
        return buildPostings({
          debitAccountId: debitAccount,
          creditAccountId: creditAccount,
          amount: l.gross,
          vat: vat ? { rate: vat.rate, kind: vat.kind, accountId: vat.accountNumber } : null,
        }).map((posting) => ({ ...posting, code }));
      })
    : [];

  const groups = new Map<string, AccountOption[]>();
  for (const a of p.accounts) groups.set(a.group, [...(groups.get(a.group) ?? []), a]);

  return (
    <form action={formAction} className="space-y-5">
      {/* KI-Erkennung */}
      <div className="rounded-lg border border-blue-200 bg-brand-50 p-4">
        <p className="text-xs font-medium tracking-wide text-brand-700 uppercase">KI-Vorschlag</p>
        <p className="mt-1 text-lg">
          Erkannt: <strong>{CATEGORIES[p.proposal.category].label}</strong>{" "}
          <span className="text-sm text-slate-600">({Math.round(p.confidence * 100)} % sicher)</span>
        </p>
        <p className="text-sm text-slate-700">{p.reasoning}</p>
        {p.proposal.ruleApplied && (
          <p className="mt-1 text-xs text-slate-600">
            Gelernt: Belege von «{p.supplier}» wurden bisher so gebucht.
          </p>
        )}
        {p.proposal.capitalized && (
          <p className="mt-1 text-xs text-slate-600">
            Betrag über der Aktivierungsgrenze → wird als Anlage gebucht (nicht als Aufwand).
          </p>
        )}
      </div>

      {p.warnings.length > 0 && (
        <ul className="space-y-1 rounded-md bg-amber-50 px-4 py-3 text-sm text-amber-900">
          {p.warnings.map((w) => (
            <li key={w}>⚠️ {w}</li>
          ))}
        </ul>
      )}
      {state?.error && <p className="error">{state.error}</p>}

      <div>
        <label className="label" htmlFor="category">Stimmt die Kategorie?</label>
        <select
          className="input"
          id="category"
          name="category"
          value={category}
          onChange={(e) => changeCategory(e.target.value as Category)}
        >
          {Object.entries(CATEGORIES).map(([key, c]) => (
            <option key={key} value={key}>{c.label}</option>
          ))}
        </select>
      </div>

      {/* Zahlungsart */}
      <fieldset>
        <legend className="label">Wie wurde bezahlt?</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
          {Object.entries(PAYMENT_METHODS).map(([key, m]) => (
            <label
              key={key}
              className={`cursor-pointer rounded-md border px-3 py-2 text-center text-sm ${
                payment === key
                  ? "border-brand-600 bg-brand-50 font-medium text-brand-700"
                  : "border-slate-300 bg-white hover:bg-slate-50"
              }`}
            >
              <input
                type="radio"
                name="payment"
                value={key}
                className="sr-only"
                checked={payment === key}
                onChange={() => setPayment(key as PaymentMethod)}
              />
              {m.label}
              <span className="block text-xs font-normal text-slate-500">{m.account}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="label" htmlFor="date">Datum</label>
          <input className="input" id="date" name="date" type="date" required defaultValue={p.proposal.date} />
        </div>
        <div>
          <label className="label" htmlFor="docNumber">Beleg-Nr.</label>
          <input className="input" id="docNumber" name="docNumber" defaultValue={p.proposal.docNumber ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="description">Beschreibung</label>
          <input className="input" id="description" name="description" required defaultValue={p.proposal.description} />
        </div>
        <div className="sm:col-span-4">
          <label className="label" htmlFor="debitAccount">Konto (Soll)</label>
          <select
            className="input"
            id="debitAccount"
            name="debitAccount"
            value={debitAccount}
            onChange={(e) => setDebitAccount(e.target.value)}
          >
            {[...groups].map(([group, list]) => (
              <optgroup key={group} label={group}>
                {list.map((a) => (
                  <option key={a.number} value={a.number}>{a.number} {a.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>
      </div>

      {/* Beträge pro MWST-Satz */}
      <div className="space-y-2">
        <p className="label">Beträge inkl. MWST</p>
        {lines.map((l, i) => (
          <div key={i} className="flex gap-2">
            <input
              className="input text-right"
              inputMode="decimal"
              aria-label="Betrag"
              value={l.gross}
              onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, gross: e.target.value } : x)))}
            />
            <select
              className="input w-36"
              aria-label="MWST-Satz"
              value={l.rate}
              onChange={(e) =>
                setLines(lines.map((x, j) => (j === i ? { ...x, rate: Number(e.target.value) } : x)))
              }
            >
              {RATES.map((r) => (
                <option key={r.value} value={r.value}>{r.label}</option>
              ))}
            </select>
            {lines.length > 1 && (
              <button
                type="button"
                className="btn-secondary"
                aria-label="Zeile entfernen"
                onClick={() => setLines(lines.filter((_, j) => j !== i))}
              >
                ✕
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          className="text-sm text-brand-600 hover:underline"
          onClick={() => setLines([...lines, { rate: 810, gross: "" }])}
        >
          + weiterer MWST-Satz
        </button>
        <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      </div>

      {/* Vorschau Buchungssatz */}
      <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
        <p className="label">Buchungssatz (Vorschau)</p>
        {preview.length === 0 ? (
          <p className="text-sm text-slate-500">
            {payment ? "Bitte Beträge prüfen." : "Bitte zuerst die Zahlungsart wählen."}
          </p>
        ) : (
          <table className="w-full text-sm" data-testid="preview">
            <tbody>
              {preview.map((r, i) => (
                <tr key={i}>
                  <td className="py-0.5 pr-2 text-slate-500">{r.debit ? "Soll" : "Haben"}</td>
                  <td className="py-0.5 pr-2 font-medium">{r.accountId}</td>
                  <td className="py-0.5 pr-2 text-slate-600">{accountName(r.accountId)}</td>
                  <td className="num py-0.5">{formatChf(r.debit || r.credit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="mt-2 text-xs text-slate-500">Total CHF {formatChf(total)}</p>
      </div>

      <SubmitButton className="btn w-full py-3 text-base sm:w-auto">✓ Bestätigen &amp; buchen</SubmitButton>
    </form>
  );
}
