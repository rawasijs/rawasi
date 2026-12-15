# @rawasi/accounting

Invoice VAT math, coupons, payment allocation, invoice status, aging, double-entry ledger.

```bash
pnpm add @rawasi/accounting
```

```ts
const totals = computeInvoice(lines, {
  priceMode: 'inclusive',
  invoiceDiscount: { type: 'percent', bps: 500 },
});
// per-line VAT, rounded per line, totals = sums of lines, vatBreakdown per rate
evaluateCoupon(coupon, { amount, now, usedCount, usedByCustomer }); // { ok, discount } or a reason
allocatePayment(15000, openInvoices); // oldest due first, rest = credit
invoiceStatus({ issued, total, paid, dueDate, now }); // draft/unpaid/partially_paid/paid/overdue/void
agingReport(openInvoices, asOf); // current, 1-30, 31-60, 61-90, 90+
validateEntry(journalLines);
trialBalance(lines, accountTypes); // double entry
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
