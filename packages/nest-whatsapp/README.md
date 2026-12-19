# @rawasi/nest-whatsapp

Ready WhatsApp module: webhook, conversations inbox, replies inside the 24 hours.

```bash
pnpm add @rawasi/nest-whatsapp
```

```ts
// main.ts: NestFactory.create(AppModule, { rawBody: true }) — the signature is checked on the raw body
WhatsAppModule.forRoot({
  store: new PrismaWhatsAppMessages(prisma), // from templates/prisma (or the TypeORM one)
  appSecret: env.WA_APP_SECRET,
  verifyToken: env.WA_VERIFY_TOKEN,
  account: (phoneNumberId) => ({ phoneNumberId, accessToken: env.WA_TOKEN }),
  onMessage: async (msg, { reply }) => {
    /* the project's bot or ticketing */
  },
});
```

Routes: `GET|POST /whatsapp/webhook` (public, signed), `GET /whatsapp/conversations`,
`GET|POST /whatsapp/conversations/:contact/messages` (text inside the 24 hours, a template
outside; `WINDOW_CLOSED` otherwise). Permission keys and auth decorators are options.

### A number per organization

Leave `defaultPhoneNumberId` out and name the number in every send; the 24 hours are counted per
number (a customer who wrote to one organization has not written to another). `inbox: false` keeps
only the webhook, and the project serves each organization its own inbox:

```ts
WhatsAppModule.forRoot({
  store,
  appSecret: env.WA_APP_SECRET,
  verifyToken: env.WA_VERIFY_TOKEN,
  inbox: false,
  account: (phoneNumberId) => numbers.credentials(phoneNumberId), // null when not yours
});

// in the project's own controller, for the organization the request acts in
const { phoneNumberId } = await numbers.of(organizationId);
await whatsapp.conversations({ page, limit, phoneNumberId });
await whatsapp.sendText(to, text, { from: phoneNumberId });
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
