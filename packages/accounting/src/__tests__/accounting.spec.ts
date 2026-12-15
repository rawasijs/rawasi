import { describe, expect, it } from 'vitest';
import { evaluateCoupon, type Coupon } from '../coupon';
import { computeInvoice } from '../invoice';
import {
  accountBalance,
  reverseEntry,
  trialBalance,
  validateEntry,
  type AccountType,
} from '../ledger';
import { agingReport, allocatePayment, invoiceStatus, refundable } from '../payments';

describe('computeInvoice', () => {
  it('splits VAT out of inclusive prices per line and adds up exactly', () => {
    const t = computeInvoice(
      [
        { quantity: 2, unitPrice: 11500 },
        { quantity: 1, unitPrice: 999 },
      ],
      { priceMode: 'inclusive' },
    );
    expect(t.lines[0]).toEqual({
      gross: 23000,
      discount: 0,
      net: 20000,
      vat: 3000,
      total: 23000,
      taxRateBps: 1500,
    });
    expect(t.lines[1]).toEqual({
      gross: 999,
      discount: 0,
      net: 869,
      vat: 130,
      total: 999,
      taxRateBps: 1500,
    });
    expect(t).toMatchObject({ subtotal: 20869, vatTotal: 3130, total: 23999 });
  });
  it('adds VAT to exclusive prices and handles fractional quantities', () => {
    const t = computeInvoice([{ quantity: 1.5, unitPrice: 10000 }], { priceMode: 'exclusive' });
    expect(t.lines[0]).toMatchObject({ gross: 15000, net: 15000, vat: 2250, total: 17250 });
  });
  it('applies line then invoice discounts, spread without losing a halala', () => {
    const t = computeInvoice(
      [
        { quantity: 1, unitPrice: 10000, discount: { type: 'percent', bps: 1000 } },
        { quantity: 1, unitPrice: 10000 },
        { quantity: 1, unitPrice: 10000 },
      ],
      { priceMode: 'exclusive', invoiceDiscount: { type: 'amount', amount: 1000 } },
    );
    expect(t.discountTotal).toBe(2000);
    expect(t.subtotal).toBe(28000);
    expect(t.lines.map((l) => l.net).reduce((a, b) => a + b, 0)).toBe(28000);
  });
  it('breaks VAT down per rate, zero-rated lines included', () => {
    const t = computeInvoice(
      [
        { quantity: 1, unitPrice: 11500 },
        { quantity: 1, unitPrice: 5000, taxRateBps: 0 },
      ],
      { priceMode: 'inclusive' },
    );
    expect(t.vatBreakdown).toEqual([
      { taxRateBps: 1500, taxable: 10000, vat: 1500 },
      { taxRateBps: 0, taxable: 5000, vat: 0 },
    ]);
  });
  it('never discounts below zero and refuses bad input', () => {
    expect(
      computeInvoice([{ quantity: 1, unitPrice: 100, discount: { type: 'amount', amount: 500 } }], {
        priceMode: 'inclusive',
      }).total,
    ).toBe(0);
    expect(() =>
      computeInvoice([{ quantity: 0, unitPrice: 100 }], { priceMode: 'inclusive' }),
    ).toThrow(RangeError);
    expect(() =>
      computeInvoice([{ quantity: 1, unitPrice: 1.5 }], { priceMode: 'inclusive' }),
    ).toThrow(RangeError);
  });
});

describe('evaluateCoupon', () => {
  const base: Coupon = {
    active: true,
    type: 'percent',
    value: 2000,
    maxDiscount: 5000,
    minOrder: 10000,
  };
  const ctx = {
    amount: 50000,
    now: new Date('2026-12-14T00:00:00Z'),
    usedCount: 0,
    usedByCustomer: 0,
  };
  it('applies a capped percentage', () => {
    expect(evaluateCoupon(base, ctx)).toEqual({ ok: true, discount: 5000 });
    expect(evaluateCoupon(base, { ...ctx, amount: 20000 })).toEqual({ ok: true, discount: 4000 });
  });
  it('never takes off more than the amount', () => {
    expect(
      evaluateCoupon({ active: true, type: 'fixed', value: 9000 }, { ...ctx, amount: 5000 }),
    ).toEqual({ ok: true, discount: 5000 });
  });
  it.each([
    [{ active: false }, {}, 'inactive'],
    [{ startsAt: new Date('2027-01-01') }, {}, 'not_started'],
    [{ endsAt: new Date('2026-12-01') }, {}, 'expired'],
    [{}, { amount: 5000 }, 'below_minimum'],
    [{ usageLimit: 10 }, { usedCount: 10 }, 'used_up'],
    [{ perCustomerLimit: 1 }, { usedByCustomer: 1 }, 'already_used'],
  ])('refuses %j %j as %s', (over, ctxOver, reason) => {
    expect(evaluateCoupon({ ...base, ...over }, { ...ctx, ...ctxOver })).toMatchObject({
      ok: false,
      reason,
    });
  });
});

describe('payments', () => {
  const d = (s: string) => new Date(`${s}T00:00:00Z`);
  it('allocates oldest first and keeps the rest as credit', () => {
    expect(
      allocatePayment(15000, [
        { id: 'b', balance: 10000, dueDate: d('2026-02-01') },
        { id: 'a', balance: 10000, dueDate: d('2026-01-01') },
      ]),
    ).toEqual({
      allocations: [
        { invoiceId: 'a', amount: 10000 },
        { invoiceId: 'b', amount: 5000 },
      ],
      unapplied: 0,
    });
    expect(
      allocatePayment(30000, [{ id: 'a', balance: 10000, dueDate: d('2026-01-01') }]).unapplied,
    ).toBe(20000);
  });
  it('computes invoice status from the amounts', () => {
    const now = d('2026-03-01');
    const s = (o: Partial<Parameters<typeof invoiceStatus>[0]>) =>
      invoiceStatus({ issued: true, total: 10000, paid: 0, dueDate: d('2026-04-01'), now, ...o });
    expect(s({ issued: false })).toBe('draft');
    expect(s({})).toBe('unpaid');
    expect(s({ paid: 4000 })).toBe('partially_paid');
    expect(s({ paid: 6000, credited: 4000 })).toBe('paid');
    expect(s({ dueDate: d('2026-02-01') })).toBe('overdue');
    expect(s({ voided: true })).toBe('void');
  });
  it('limits refunds to what is left', () => {
    expect(refundable(10000, 3000)).toBe(7000);
    expect(refundable(10000, 12000)).toBe(0);
  });
  it('ages receivables', () => {
    const buckets = agingReport(
      [
        { id: '1', balance: 100, dueDate: d('2026-03-10') },
        { id: '2', balance: 200, dueDate: d('2026-02-15') },
        { id: '3', balance: 300, dueDate: d('2025-10-01') },
        { id: '4', balance: 0, dueDate: d('2025-01-01') },
      ],
      d('2026-03-01'),
    );
    expect(buckets.map((b) => [b.label, b.amount])).toEqual([
      ['current', 100],
      ['1-30', 200],
      ['31-60', 0],
      ['61-90', 0],
      ['90+', 300],
    ]);
  });
});

describe('ledger', () => {
  it('accepts a balanced entry and explains what is wrong with others', () => {
    expect(
      validateEntry([
        { accountId: 'cash', debit: 11500, credit: 0 },
        { accountId: 'sales', debit: 0, credit: 10000 },
        { accountId: 'vat', debit: 0, credit: 1500 },
      ]),
    ).toEqual([]);
    expect(validateEntry([{ accountId: 'cash', debit: 100, credit: 100 }])).toEqual([
      'an entry needs at least two lines',
      'line 1: either a debit or a credit',
    ]);
    expect(
      validateEntry([
        { accountId: 'a', debit: 100, credit: 0 },
        { accountId: 'b', debit: 0, credit: 90 },
      ]),
    ).toEqual(['debits (100) and credits (90) differ']);
  });
  it('reverses by swapping sides', () => {
    expect(reverseEntry([{ accountId: 'cash', debit: 5, credit: 0 }])).toEqual([
      { accountId: 'cash', debit: 0, credit: 5 },
    ]);
  });
  it('reads balances on each account’s normal side', () => {
    expect(accountBalance('asset', 100, 30)).toBe(70);
    expect(accountBalance('revenue', 0, 500)).toBe(500);
  });
  it('builds a balanced trial balance', () => {
    const accounts = new Map<string, AccountType>([
      ['cash', 'asset'],
      ['sales', 'revenue'],
      ['vat', 'liability'],
    ]);
    const tb = trialBalance(
      [
        { accountId: 'cash', debit: 11500, credit: 0 },
        { accountId: 'sales', debit: 0, credit: 10000 },
        { accountId: 'vat', debit: 0, credit: 1500 },
        { accountId: 'cash', debit: 0, credit: 500 },
        { accountId: 'sales', debit: 500, credit: 0 },
      ],
      accounts,
    );
    expect(tb).toMatchObject({ totalDebit: 11000, totalCredit: 11000, balanced: true });
    expect(tb.rows.find((r) => r.accountId === 'sales')).toEqual({
      accountId: 'sales',
      type: 'revenue',
      debit: 0,
      credit: 9500,
    });
    expect(() => trialBalance([{ accountId: 'x', debit: 1, credit: 0 }], accounts)).toThrow(
      /Unknown account/,
    );
  });
});
