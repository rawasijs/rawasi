---
'@rawasi/nest-whatsapp': minor
'@rawasi/whatsapp': patch
---

`@rawasi/nest-whatsapp` serves several business numbers (one per organization): the 24 hours are
counted per number (`WhatsAppStore.lastInboundAt(contact, phoneNumberId)`), the inbox and a thread
read one number (`conversations({ phoneNumberId })`, `thread(contact, { phoneNumberId })`),
`defaultPhoneNumberId` is optional when every send names its `from`, and `inbox: false` keeps only
the webhook routes for a project serving its own inbox. Existing stores keep working: the new
parameters are optional. Both packages ship `ai/guidelines.md`.
