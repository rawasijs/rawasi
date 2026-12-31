---
name: rawasi-webhook
description: Tell another system when something happens in this project. Use when asked for webhooks, «أبلغ نظامنا», connecting Zapier, Make, an accounting system or an ERP that should know at once of a booking, an order or a payment (for a system that calls this API itself, use a key under connections).
---

# Another system told of what happens

Adding a system, its address and its secret, signing, trying again, turning off one that is down and the log
are ready («إشعارات الأنظمة الأخرى» in the settings). Never call `fetch` on another system's address from a
module, and never write a retry loop or a table of deliveries.

**Is it a module `make:module` made?** Then write no code: its `created`, `updated` and `deleted` are offered.

**Something of its own** (a booking confirmed):

1. **What happens to it**, told once in the service's `onModuleInit` (`@Inject(WEBHOOKS) webhooks: IWebhooks`,
   global). The resource is its name in `common/permissions.ts`: whoever may not view it cannot pick it.

   ```ts
   this.webhooks.kind('bookings', {
     confirmed: { ar: 'تأكد حجز', en: 'Booking confirmed' },
     cancelled: { ar: 'أُلغي حجز', en: 'Booking cancelled' },
   });
   ```

2. **Saying it happened**, after the change is saved and outside its transaction. It never throws.

   ```ts
   await this.webhooks.happened('bookings', 'confirmed', {
     scopeId: organizationId, // left out in an app without organizations
     once: booking.id, // where it may be said again: a job tried twice
     data: { id: booking.id, number: booking.number, total: booking.total },
   });
   ```

   `data` has ids, numbers, amounts and statuses. No name, mobile or email: the other system reads those
   through the API with a key of its own.

3. **Test it:** override `WebhookSender` with a stand-in (as `test/e2e/webhooks.e2e-spec.ts` does): one
   delivery, with the id; said twice with the same `once`, still one.
