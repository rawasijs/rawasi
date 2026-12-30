---
title: The AI model and its cost
description: The app's AI model, chosen in the admin with its key sealed, what each feature cost this month in riyals, and the limits that stop it.
---

Whatever in the app speaks to an AI model (the assistant, and what you add) uses one model, set in one
place: «الإعدادات» → «نموذج الذكاء الاصطناعي» (`/ai/model`, for `ai-settings:view` and `update`).

- **The provider:** Claude, ChatGPT, Gemini, or any service that speaks OpenAI's format at a public
  `https` address.
- **The key** is sealed with `ENCRYPTION_KEYS` and never shown again; only its last four characters are.
  It is sent only to the provider and address it was given for: change either, and a new one is asked for.
- **The model** is picked from those the provider offers that key, and «جرّب الاتصال» asks it for one word.

Until one is chosen there, the server's own settings are used (`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`,
`AI_BASE_URL` in `apps/api/.env`). Turning it off in the admin is off, whatever the server says.

## What it costs

«استهلاك الذكاء الاصطناعي» (`/ai/usage`, for `ai-usage:view` and `update`) shows what this month cost in
riyals: in all, by feature, and day by day. Every answer's tokens are counted at the model's price.

- **Claude's models** have their prices built in, and a price you write replaces them.
- **Any other model** needs its price written (dollars per million tokens, as its provider lists it).
  Until then its tokens are taken at a dear model's price, shown apart as an estimate, and held against
  the limits so. A model with no known price is never counted as free.
- The figures are the app's own count, near the provider's bill and not in its place.

## The limits

A limit a month for the whole app, and one for each feature; an empty field is no limit, and 0 stops the
feature. Past it, calls answer `AI_LIMIT_REACHED` until the month ends (in Riyadh). While a call is on its
way, about what it may cost is kept aside, so many at once do not run far past a limit together: each
may still end a little over what was kept for it.

With organizations, the assistant's `AI_MONTHLY_TOKENS` still holds for each of them, in tokens. The model,
the cost and these limits are the app's own, for the people who run it.

## A feature of your own

Name it in `apps/api/src/modules/ai/ai-features.ts` (with the limit it starts with) and in `ai.features`
in `packages/strings`, import `AiModule`, and call the model through `AiCalls`:

```ts
const answer = await this.calls.ask('summaries', {
  system: 'Summarise the request in one line.',
  messages: [{ role: 'user', content: [{ type: 'text', text }] }],
  maxTokens: 2_000,
});
```

`calls.with('summaries', (model, onUsage) => …)` is for several answers in a row: call `onUsage` after
each. Never make a model yourself: what it spends would be neither counted nor stopped. In the tests, put a
model of your own in `MODEL_FROM`'s place (`modules/ai/tests/fixtures.ts`, `test/e2e/ai.e2e-spec.ts`).

## Routes

```text
GET  /api/v1/ai/settings           the model in use, never its key
PUT  /api/v1/ai/settings           { provider, model, baseUrl?, apiKey?, priceInput?, priceOutput? }
POST /api/v1/ai/settings/models    the models a provider offers a key
POST /api/v1/ai/settings/test      one word asked of the model
GET  /api/v1/ai/usage              this month by feature, the last thirty days, the limits
PUT  /api/v1/ai/usage/limits       { total, features: [{ feature, limit }] }, in halalas
```
