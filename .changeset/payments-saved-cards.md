---
'@rawasi/payments': minor
---

Kept cards, for a subscription's renewals. `saveCard` on a payment asks the gateway to keep the
card (Tap's Save Card, PayTabs' tokenisation); the paid payment's event carries it as `savedCard`.
Moyasar keeps a card from its payment form on your page: `moyasar.savedCard(token)` checks the
form's token with Moyasar. `chargeSavedCard` charges a kept card without the payer
(merchant-initiated: Moyasar's token payment with an idempotent id, Tap's fresh token under the
payment agreement with an idempotency key, PayTabs' recurring transaction), and `deleteSavedCard`
removes it; `chargesSavedCards(provider)` tells which gateways do it, and
`keepsCardOnPaymentPage` whether `saveCard` keeps it on the gateway's page (Tap, PayTabs) or your
page keeps it with the gateway's form (Moyasar). A PayTabs charge with no
answer is the new `CHARGE_OUTCOME_UNKNOWN`. The other gateways refuse `saveCard` instead of
ignoring it. Tap's new bodies are checked against its published schemas.
