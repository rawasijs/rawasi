# @rawasi/webhooks

Signed outgoing webhooks with retries.

```bash
pnpm add @rawasi/webhooks
```

```ts
await dispatchDelivery(delivery, { store, send: (i) => sendWebhook(i), headerPrefix: 'acme' });
verifySignature(req.headers['x-acme-signature'], rawBody, secret, nowSeconds); // for receivers
```

`t=<unix>,v1=<HMAC-SHA256>` signatures, retries after 1/5/30/120/720 minutes, pausing after 20
failures in a row, private addresses refused just before each send.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
