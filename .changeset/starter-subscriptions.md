---
'create-rawasi': minor
---

The starter has subscriptions: the plans (`apps/api/src/modules/billing/plans.ts`), «my
subscription» in the web and phone apps (subscribe, pay on the payment gateway's page with the card
kept, move to another plan, cancel and take it back, forget the card, the invoices), the gateway
from `PAYMENT_DRIVER` (Tap, PayTabs or Moyasar), its webhook, renewals charged to the kept card by
a daily job, and an email when an invoice waits for payment. Three tables and their migrations,
the `subscriptions:view|update|manage` permissions (the default role manages its own
subscription), the error codes in Arabic, and e2e tests with a stand-in gateway.
