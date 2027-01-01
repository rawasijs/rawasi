# @rawasi/payments

## 0.38.0

### Patch Changes

- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/shared@0.27.0

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/shared@0.20.0

## 0.19.0

### Minor Changes

- 3c2cf6a: Kept cards, for a subscription's renewals. `saveCard` on a payment asks the gateway to keep the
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

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0

## 0.18.0

### Minor Changes

- e4d3c4a: **`@rawasi/payments`: the Saudi gateways.** Seven drivers join HyperPay behind the same
  `PaymentProvider` port, each built from the gateway's official documentation:
  
  - `Moyasar`: hosted checkouts (mada, Visa, Mastercard, Apple Pay, Samsung Pay, STC Pay).
  - `Tap`: charges on Tap's page; webhooks checked by their `hashstring`.
  - `PayTabs`: the hosted payment page in each region; callbacks checked by their signature, and
    `payTabsReturnSignature` for the payer's return, pinned to PayTabs' own example.
  - `Geidea`: the hosted checkout, with signed sessions and refunds.
  - `Aps` (Amazon Payment Services, PayFort): a signed form for the payer's browser, check status,
    refunds, and `apsSignature`.
  - `Tabby` and `Tamara`: buy now, pay later. `lookup` takes what the payer approved (Tabby:
    captured; Tamara: authorised).
  
  The port grows to carry what these gateways need:
  
  - A payment takes `returnUrl`, `cancelUrl`, `webhookUrl`, `description`, `locale`, the payer's
    `phone`, `shipping`, `items`, `vatAmount`, `shippingAmount` and `history`.
  - A session gives `redirectUrl`, or a `form` to post (APS).
  - New error codes: `PAYMENT_DETAILS_MISSING` names what a gateway needs that the payment lacks;
    `PAYMENT_DECLINED` is a payer the gateway will not take before its page (Tabby).
  
  Breaking, as a 0.x minor may be (no project takes payments through this package yet):
  
  - `verifyWebhook` now returns a promise. Where a gateway's webhook does not vouch for its own
    content (Moyasar, Tabby, Tamara, Geidea), the gateway is asked, and its answer is the event.
  - `BillingAddress` is now `PaymentAddress`.
  - Merge an event's `reference` into the one you keep, instead of replacing it.
  
  Moyasar may hold a new webhook until its one-time verification code comes back; `verifyWebhook`
  sends the code back as it arrives (the secret token checked first) and keeps it out of the log.
  
  What is sent to Tabby, Tamara, Tap and Geidea is checked against the API schemas they publish
  (`pnpm --filter @rawasi/payments schema-check`, after a build).

### Patch Changes

- @rawasi/shared@0.18.0

## 0.17.0

### Minor Changes

- 361dcb6: **New package, `@rawasi/payments`:** payment gateways behind one `PaymentProvider` port, in halalas.
  Each gateway can create a checkout, `lookup` what became of a payment, make refunds and verify its
  webhooks. `amountMatches` checks that a payment was for the amount asked. HyperPay comes first,
  taken from a store where it runs:
  
  - mada, Visa and Mastercard, each with its own entity.
  - The card form is drawn on the project's own page (with its integrity hash).
  - Webhooks are encrypted with AES-256-GCM and believed only with the whole 16-byte tag.
  - The test server's rules are built in.
  - A token HyperPay refuses is `PAYMENT_NOT_CONFIGURED`, never a declined payment.
  - A refund that gets no answer is `REFUND_OUTCOME_UNKNOWN` and is never marked retriable: HyperPay
    has no idempotency key.
  
  **`@rawasi/notify`:** `FourJawalySms`, SMS through 4Jawaly:
  
  - The key pair goes in a Basic header.
  - Refused numbers are read from `error_numbers`, in 4Jawaly's own words.
  - `checkSender()` tests the connection for a settings page. It checks the keys and the sender name
    and sends nothing.

### Patch Changes

- @rawasi/shared@0.17.0
