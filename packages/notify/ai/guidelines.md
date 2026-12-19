Messages to people on every channel, in Arabic and English.

- Every message is a `NotificationTemplate` (`key`, and `email`/`sms`/`whatsapp`/`push`/`inApp`
  texts with `{{name}}` placeholders, `ar` and `en`); a missing value is an error, never a hole.
- Send with `notifier.notify({ templateKey, recipient: { userId?, email?, phone?, locale }, vars,
channels?, subject: { type, id } })`. It never throws: one channel failing never stops the
  others; each attempt comes back as a record and goes to the `DeliveryLog`, the address masked.
- Send from a job, not inside the request; `channels: ['sms']` for a sign-in code.
- `attachments: [{ filename, content, contentType }]` go with the email only (a PDF invoice).
- `allows(userId, templateKey, channel)` is where a person's preferences are applied.
- **Arabic:** values are isolated where the sentence would scramble them («INV-…» or «+966…» in
  Arabic, an Arabic name in English): FSI … PDI in text, `<bdi>` in HTML; never add marks yourself.
  An Arabic SMS is UCS-2: 70 characters a message, 67 a part after that (`smsLength`); the log
  records `segments`, and `smsMaxSegments` refuses a longer one (`sms_too_long`). Keep SMS short.
- Providers: `ResendEmail`, `SmtpEmail`, `UnifonicSms`, `FourJawalySms`, `TaqnyatSms`, `MsegatSms`,
  `WhatsAppCloud` (approved templates), `ExpoPush`; `LogSender` stands in for each in development
  and tests (`.sent`).
