---
'create-rawasi': minor
'@rawasi/make': minor
---

Payment links: the new `payment-links` feature (`pnpm rawasi add payment-links`; it needs `accounts`).

- **An amount asked of a customer**, sent by WhatsApp, email or SMS and paid on a page of its own (`/pay/<token>`) through Moyasar, Tap or PayTabs. Money that came another way is written down.
- **Each organization's own gateway**, its keys sealed and tried from the admin, apart from the one its subscription is paid through. A pretend gateway tries the whole way while developing.
- **Paid on the gateway's word alone**, for the very amount: asked when the payer comes back and twice after, or told by its webhook. One paid twice is told.
- **Refunds**, all or part, never more than was paid and never sent again by themselves when an answer is lost. With `approvals`, the team sets who agrees to them.
- **An issued invoice, or any module's record**, is paid from a link with `@Inject(PAYMENT_LINKS)`: `kind()` once, then `ask()`; the `rawasi-payment-link` skill says how.
- Keys: `payment-links:view`, `create`, `update`, `refund` and `payment-link-settings:*`.
