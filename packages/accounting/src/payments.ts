import type { Halalas } from '@rawasi/shared';

export interface OpenInvoice {
  id: string;
  /** What is still owed, in halalas. */
  balance: Halalas;
  dueDate: Date;
}

/**
 * Spreads a payment over open invoices, oldest due first (then by id, so it is repeatable).
 * Whatever is left is `unapplied` (a credit on the account).
 */
export function allocatePayment(amount: Halalas, invoices: readonly OpenInvoice[]) {
  if (!Number.isInteger(amount) || amount < 0)
    throw new RangeError('amount must be non-negative halalas');
  let left = amount;
  const allocations: { invoiceId: string; amount: Halalas }[] = [];
  const ordered = [...invoices]
    .filter((i) => i.balance > 0)
    .sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime() || a.id.localeCompare(b.id));
  for (const inv of ordered) {
    if (left === 0) break;
    const take = Math.min(left, inv.balance);
    allocations.push({ invoiceId: inv.id, amount: take });
    left -= take;
  }
  return { allocations, unapplied: left };
}

export const INVOICE_STATUSES = [
  'draft',
  'void',
  'unpaid',
  'partially_paid',
  'paid',
  'overdue',
] as const;
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number];

/** The status a person sees, computed from the amounts (never stored by hand). */
export function invoiceStatus(input: {
  issued: boolean;
  voided?: boolean;
  total: Halalas;
  paid: Halalas;
  credited?: Halalas;
  dueDate: Date | null;
  now: Date;
}): InvoiceStatus {
  if (input.voided) return 'void';
  if (!input.issued) return 'draft';
  const owed = input.total - input.paid - (input.credited ?? 0);
  if (owed <= 0) return 'paid';
  if (input.dueDate && input.now > input.dueDate) return 'overdue';
  return input.paid > 0 ? 'partially_paid' : 'unpaid';
}

/** How much can still be refunded: never more than was paid less what was refunded. */
export function refundable(paid: Halalas, refunded: Halalas): Halalas {
  return Math.max(0, paid - refunded);
}

export interface AgingBucket {
  label: string;
  /** Days past due, inclusive; `to` null for the last bucket. */
  from: number;
  to: number | null;
  amount: Halalas;
  count: number;
}

/** Receivables by days overdue: current, 1–30, 31–60, 61–90, 90+ (boundaries configurable). */
export function agingReport(
  invoices: readonly OpenInvoice[],
  asOf: Date,
  boundaries: readonly number[] = [30, 60, 90],
): AgingBucket[] {
  const ranges = [{ label: 'current', from: -Infinity, to: 0 }];
  let prev = 0;
  for (const b of boundaries) {
    ranges.push({ label: `${prev + 1}-${b}`, from: prev + 1, to: b });
    prev = b;
  }
  ranges.push({ label: `${prev}+`, from: prev + 1, to: Infinity });
  const buckets = ranges.map((r) => ({
    label: r.label,
    from: Number.isFinite(r.from) ? r.from : 0,
    to: Number.isFinite(r.to) ? r.to : null,
    amount: 0,
    count: 0,
  }));
  for (const inv of invoices) {
    if (inv.balance <= 0) continue;
    const days = Math.floor((asOf.getTime() - inv.dueDate.getTime()) / 86_400_000);
    const i = ranges.findIndex((r) => days >= r.from && days <= r.to);
    buckets[i]!.amount += inv.balance;
    buckets[i]!.count += 1;
  }
  return buckets;
}
