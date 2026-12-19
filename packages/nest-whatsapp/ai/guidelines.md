WhatsApp for a Nest app: the signed webhook, the inbox, replies inside the 24 hours.

- `WhatsAppModule.forRoot({ store, appSecret, verifyToken, account, onMessage?, onStatus? })`;
  create the app with `{ rawBody: true }` (the webhook's signature is checked on the raw body).
- `account(phoneNumberId)` gives a business number's credentials, or null for one that is not
  yours. Several numbers (one per organization): every send names its own (`{ from }`), and
  `defaultPhoneNumberId` is left out.
- `inbox: false` keeps only the webhook routes, for a project serving its own inbox (filtered by
  organization) through `WhatsAppService.conversations({ phoneNumberId })` and
  `thread(contact, { phoneNumberId })`.
- Free text only within 24 hours of the customer's last message to that same number
  (`WHATSAPP_WINDOW_CLOSED`); otherwise an approved template (`sendTemplate`). Meta refusing is
  `WHATSAPP_SEND_FAILED` with Meta's code in `meta.code`. Add both codes to the project's errors.
- `onMessage` and `onStatus` errors are logged, never fail the webhook: do slow work in a job.
- The store is a port (`WhatsAppStore`): the Prisma and TypeORM templates implement it.
