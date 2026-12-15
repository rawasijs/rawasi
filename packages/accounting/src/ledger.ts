import type { Halalas } from '@rawasi/shared';

export const ACCOUNT_TYPES = ['asset', 'liability', 'equity', 'revenue', 'expense'] as const;
export type AccountType = (typeof ACCOUNT_TYPES)[number];

/** The side an account grows on: assets and expenses on the debit side, the rest on credit. */
export function normalSide(type: AccountType): 'debit' | 'credit' {
  return type === 'asset' || type === 'expense' ? 'debit' : 'credit';
}

export interface JournalLine {
  accountId: string;
  debit: Halalas;
  credit: Halalas;
  memo?: string;
}

/**
 * What is wrong with a journal entry, or an empty list: at least two lines, each line debit or
 * credit (not both, not neither, never negative, whole halalas), and debits equal credits.
 */
export function validateEntry(lines: readonly JournalLine[]): string[] {
  const errors: string[] = [];
  if (lines.length < 2) errors.push('an entry needs at least two lines');
  lines.forEach((l, i) => {
    const n = i + 1;
    if (!Number.isInteger(l.debit) || !Number.isInteger(l.credit))
      errors.push(`line ${n}: amounts must be whole halalas`);
    if (l.debit < 0 || l.credit < 0) errors.push(`line ${n}: amounts cannot be negative`);
    if (l.debit > 0 === l.credit > 0) errors.push(`line ${n}: either a debit or a credit`);
    if (!l.accountId) errors.push(`line ${n}: account is required`);
  });
  const debit = lines.reduce((s, l) => s + l.debit, 0);
  const credit = lines.reduce((s, l) => s + l.credit, 0);
  if (debit !== credit) errors.push(`debits (${debit}) and credits (${credit}) differ`);
  return errors;
}

/** The entry that cancels another: same accounts, sides swapped. Posted entries are reversed, never edited. */
export function reverseEntry(lines: readonly JournalLine[]): JournalLine[] {
  return lines.map((l) => ({ ...l, debit: l.credit, credit: l.debit }));
}

/** An account's balance on its normal side (positive = normal). */
export function accountBalance(type: AccountType, debits: Halalas, credits: Halalas): Halalas {
  return normalSide(type) === 'debit' ? debits - credits : credits - debits;
}

export interface TrialBalanceRow {
  accountId: string;
  type: AccountType;
  debit: Halalas;
  credit: Halalas;
}

/** Per account: net debit or credit; the totals of the two columns must match. */
export function trialBalance(
  lines: readonly Pick<JournalLine, 'accountId' | 'debit' | 'credit'>[],
  accounts: ReadonlyMap<string, AccountType>,
): { rows: TrialBalanceRow[]; totalDebit: Halalas; totalCredit: Halalas; balanced: boolean } {
  const sums = new Map<string, { d: number; c: number }>();
  for (const l of lines) {
    const s = sums.get(l.accountId) ?? { d: 0, c: 0 };
    s.d += l.debit;
    s.c += l.credit;
    sums.set(l.accountId, s);
  }
  const rows: TrialBalanceRow[] = [];
  for (const [accountId, s] of [...sums.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const type = accounts.get(accountId);
    if (!type) throw new Error(`Unknown account: ${accountId}`);
    const net = s.d - s.c;
    rows.push({ accountId, type, debit: net > 0 ? net : 0, credit: net < 0 ? -net : 0 });
  }
  const totalDebit = rows.reduce((t, r) => t + r.debit, 0);
  const totalCredit = rows.reduce((t, r) => t + r.credit, 0);
  return { rows, totalDebit, totalCredit, balanced: totalDebit === totalCredit };
}
