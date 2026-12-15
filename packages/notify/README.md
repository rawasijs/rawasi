# @rawasi/notify

Email, SMS, WhatsApp, push and in-app with bilingual templates.

```bash
pnpm add @rawasi/notify
```

```ts
const notifier = new Notifier({
  templates: [orderReady], // email/sms/whatsapp/push/inApp, ar + en
  email: new ResendEmail({ apiKey, from }), // or SmtpEmail
  sms: new UnifonicSms({ appSid, senderId }), // or TaqnyatSms, MsegatSms
  whatsapp: new WhatsAppCloud({ phoneNumberId, accessToken, apiVersion: 'v21.0' }),
  push: new ExpoPush(),
  inApp: notificationsRepository,
  layout: { brandName: 'Acme' },
  log: deliveryLogRepository,
  allows: (userId, key, channel) => preferences.allows(userId, key, channel),
});
await notifier.notify({
  templateKey: 'order.ready',
  recipient,
  vars: { id: 'A-12' },
  subject: { type: 'order', id: order.id }, // kept with every attempt
});
await deliveryLogRepository.forSubject('order', order.id, 10); // what was sent about it, newest first
```

One channel failing never stops the others or throws; every attempt is logged with the address
masked. `LogSender` stands in for every provider in development.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
