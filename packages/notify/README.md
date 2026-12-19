# @rawasi/notify

Email, SMS, WhatsApp, push and in-app with bilingual templates.

```bash
pnpm add @rawasi/notify
```

```ts
const notifier = new Notifier({
  templates: [orderReady], // email/sms/whatsapp/push/inApp, ar + en
  email: new ResendEmail({ apiKey, from }), // or SmtpEmail
  sms: new UnifonicSms({ appSid, senderId }), // or FourJawalySms, TaqnyatSms, MsegatSms
  whatsapp: new WhatsAppCloud({ phoneNumberId, accessToken, apiVersion: 'v21.0' }),
  push: new ExpoPush(),
  inApp: notificationsRepository,
  layout: { brandName: 'Acme' },
  log: deliveryLogRepository,
  allows: (userId, key, channel) => preferences.allows(userId, key, channel),
  smsMaxSegments: 3, // an Arabic SMS is 70 characters a message: refuse one costing more than 3
});
// In Arabic, a value with Latin letters or a sign is isolated (FSI … PDI, <bdi> in HTML), so
// «الفاتورة INV-2026-000001 صدرت» and «+966 55 123 4567» keep their order (isolateValues: false
// turns it off). Each SMS's log entry has `segments`: what it costs.
smsLength('رمز التحقق 482913'); // { encoding: 'ucs2', units: 17, segments: 1 }
await notifier.notify({
  templateKey: 'order.ready',
  recipient,
  vars: { id: 'A-12' },
  subject: { type: 'order', id: order.id }, // kept with every attempt
  attachments: [{ filename: 'A-12.pdf', content: pdfBytes, contentType: 'application/pdf' }], // email only
});
await deliveryLogRepository.forSubject('order', order.id, 10); // what was sent about it, newest first
```

One channel failing never stops the others or throws; every attempt is logged with the address
masked. `LogSender` stands in for every provider in development.

A sign-in code by SMS, with `OtpChallenges` from `@rawasi/nest-auth` (the code goes to the
sender, never to a log):

```ts
const sms = new FourJawalySms({ apiKey, apiSecret, sender: 'MyBrand' }); // the approved sender name
await sms.checkSender(); // a settings page's "test the connection": keys and sender, nothing sent
const issued = await otp.issue(phone, 'login', new Date());
if (issued.ok) await sms.send({ to: phone, body: `رمز الدخول: ${issued.code}` });
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
