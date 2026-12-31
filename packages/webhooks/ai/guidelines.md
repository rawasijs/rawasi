Outgoing webhooks: other systems told of what happens, signed and tried again.

- `dispatchDelivery(delivery, { store, send, headerPrefix })` makes one try and says through the store
  when the next one is; call it from a job. `sendWebhook` checks the address again right before it
  sends (private addresses are refused) and follows no redirect.
- `headerPrefix: 'webhook'` gives `x-webhook-signature` (`t=<unix>,v1=<HMAC-SHA256>`),
  `x-webhook-event` and `x-webhook-delivery`. A receiver checks with `verifySignature` over the raw
  body, and acts once on each delivery id.
- The body holds ids and statuses, never a person's name, number or email.
- An endpoint's secret is kept sealed (`SecretBox`) and shown once.
- In a project with the `webhooks` feature, none of this is called by hand: a module says
  `webhooks.kind(…)` and `webhooks.happened(…)` (`@Inject(WEBHOOKS)`).
