# @rawasi/whatsapp

WhatsApp Cloud API: send, receive webhooks, media, 24-hour window.

```bash
pnpm add @rawasi/whatsapp
```

```ts
const wa = new WhatsAppClient({ phoneNumberId, accessToken, apiVersion: 'v21.0' });
await wa.sendTemplate(to, 'order_ready', 'ar', ['A-12']);                 // outside the 24 hours
if (canReplyFreely(lastCustomerMessageAt, now)) await wa.sendText(to, 'أهلاً');
await wa.sendChoices(to, 'اختر الفرع', branches.map((b) => ({ id: b.id, title: b.name }))); // buttons or a list

// webhook route (raw body enabled)
verifySubscription(req.query, env.WA_VERIFY_TOKEN);                  // GET: echo the challenge
if (!verifyWebhookSignature(req.rawBody, req.headers['x-hub-signature-256'], env.WA_APP_SECRET)) throw …;
for (const e of parseWebhook(req.body)) { /* messages of every type, delivery statuses */ }
const file = await downloadMedia(config, e.media.id);                 // only from Meta's hosts, size-capped
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
