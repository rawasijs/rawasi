---
name: rawasi-payment-link
description: Let a customer pay for a record of this project from a link. Use when asked for online payment, «رابط دفع», paying for a booking, an order, a quotation or a course, deposits, refunds, or connecting Moyasar, Tap or PayTabs for customers' payments (not the organizations' subscriptions).
---

# Paid by a customer from a link

The link and its page, the gateway and its keys, the webhook, receipts, transfers written down and refunds are
ready («روابط الدفع»). Never add a gateway, a webhook, a `is_paid` switch or a card form to a module: its
records ask instead.

**Is it only an amount, with no record behind it?** Then write no code: the team makes the link under «روابط
الدفع», and sets the gateway in the settings.

**A record of the project's own** (a booking, an order):

1. **Its kind**, told once in the service's `onModuleInit` (`@Inject(PAYMENT_LINKS) paymentLinks:
IPaymentLinks`, global):

   ```ts
   this.paymentLinks.kind('bookings', {
     label: { ar: 'حجز', en: 'Booking' },
     permission: 'bookings:view',
     page: (id) => `/bookings/${id}`,
     read: async ({ scopeId, subjectId }) => {
       const b = await this.repo.find(scopeId, subjectId);
       if (!b || b.status !== 'waiting') return null; // nothing to pay
       return { payerName: b.name, payerPhone: b.mobile, description: b.service, amount: b.total };
     },
     paid: ({ subjectId }) => this.repo.move(subjectId, 'waiting', 'confirmed'),
     refunded: ({ subjectId }) => this.repo.move(subjectId, 'confirmed', 'refunded'),
   });
   ```

   `amount` is in halalas, VAT included, read from the record and never from the browser. `paid` and
   `refunded` run in a job tried again when they throw: written so that a second run changes nothing.
   `refunded` is told each amount given back, which may be a part.

2. **Asking**, after the record is committed: `await this.paymentLinks.ask({ scopeId, kind: 'bookings',
subjectId: booking.id, createdById: me.userId })` gives `{ id, url }` to send, or null when there is
   nothing to pay. Or let the team press for it: on its page in the web app,
   `<PaymentCard record={{ subjectType: 'bookings', subjectId: booking.id }} />`.
3. **Nothing is paid until `paid` runs.** Never confirm a record because the payer came back.
4. **Test it:** override `PROVIDER_FROM` with a stand-in gateway (as `test/e2e/payment-links.e2e-spec.ts`
   does): paid, the record moves; another amount, it does not; asked twice, one link.
5. **Try it** without an account: «بوابة تجريبية» in the settings, while developing.
