import type { Posting } from "./postings";

export type AccountTypeName = "ASSET" | "LIABILITY" | "EXPENSE" | "REVENUE";

/** Saldo pro Konto als Soll minus Haben (Rappen). */
export function computeBalances(lines: Pick<Posting, "accountId" | "debit" | "credit">[]) {
  const balances = new Map<string, number>();
  for (const l of lines) {
    balances.set(l.accountId, (balances.get(l.accountId) ?? 0) + l.debit - l.credit);
  }
  return balances;
}

/**
 * Fasst Salden zu Bilanz- und Erfolgszahlen zusammen.
 * Passiven und Ertrag werden positiv ausgewiesen (Haben-Saldo).
 */
export function summarize(
  balances: Map<string, number>,
  types: Map<string, AccountTypeName>,
) {
  let assets = 0;
  let liabilities = 0;
  let expense = 0;
  let revenue = 0;
  for (const [accountId, balance] of balances) {
    switch (types.get(accountId)) {
      case "ASSET":
        assets += balance;
        break;
      case "LIABILITY":
        liabilities -= balance;
        break;
      case "EXPENSE":
        expense += balance;
        break;
      case "REVENUE":
        revenue -= balance;
        break;
    }
  }
  return { assets, liabilities, expense, revenue, profit: revenue - expense };
}

/** Saldo in der natürlichen Richtung des Kontos (Passiven/Ertrag positiv im Haben). */
export function displayBalance(balance: number, type: AccountTypeName): number {
  return type === "LIABILITY" || type === "REVENUE" ? -balance : balance;
}
