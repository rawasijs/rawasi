---
title: WhatsApp
description: Each organization has its own WhatsApp Business number, reads its customers' conversations and replies.
---

A project made with WhatsApp (the `whatsapp` feature, which needs organizations: on by default, or
added later with `pnpm rawasi add whatsapp`) has a «واتساب» page. Each organization connects its own
number from Meta, and sees only its own conversations.

## What people see

- **The conversations:** one customer a line, the last message, when, and how many of theirs are
  unanswered. Searchable by the customer's number or name; it refreshes itself every 15 seconds.
- **A conversation:** the messages oldest first, each sent one's status (sent, delivered, read,
  failed) and who on the team sent it.
- **Replying:**
  - **Within 24 hours of the customer's last message:** free text.
  - **After them, or to start a conversation:** an approved Meta template, by its name, language
    and values in order. WhatsApp itself requires this (`WHATSAPP_WINDOW_CLOSED`).
- **«رقم واتساب»:** where someone allowed connects the organization's number, and sees the webhook's
  address.

## Connecting

**Once for your app (whoever runs it):**

1. Make an app in Meta for Developers and add the WhatsApp product to it.
2. Set in `apps/api/.env`:

   ```bash
   WHATSAPP_APP_SECRET=…      # the App secret from the app's settings
   WHATSAPP_VERIFY_TOKEN=…    # any long text you choose, typed in Meta too
   ```

3. In Meta's webhook settings: the address `https://<your API>/api/v1/whatsapp/webhook`, the same
   `WHATSAPP_VERIFY_TOKEN`, and a subscription to the `messages` field.

Without those two settings the webhook refuses everything, and the «رقم واتساب» page says so.

**For each organization:** WhatsApp Manager gives the Phone number ID and a system user's access
token with `whatsapp_business_messaging`; they go in «رقم واتساب». The app checks them with Meta
before keeping them (`WHATSAPP_NUMBER_REFUSED` when Meta refuses), seals the token with
`ENCRYPTION_KEYS` and never sends it back. A number belongs to one organization only
(`WHATSAPP_NUMBER_TAKEN`).

## Each organization its own

- **An incoming message:** kept with the organization whose number it reached. A message for a
  number no organization has connected is dropped.
- **The 24 hours:** counted per number. A customer who wrote to one organization has not written to
  another.
- **Disconnecting:** the conversations stay with the organization, and nothing new arrives until a
  number is connected again.

## Permissions

| Key                        | Opens                                      |
| -------------------------- | ------------------------------------------ |
| `whatsapp:view`            | reading the conversations                  |
| `whatsapp:send`            | replying and starting conversations        |
| `whatsapp-settings:view`   | seeing the connected number                |
| `whatsapp-settings:update` | connecting and disconnecting (people only) |

## Routes

```text
GET    /api/v1/whatsapp/number                          the number, and whether messages arrive
PUT    /api/v1/whatsapp/number                          { phoneNumberId, accessToken }: connect it
DELETE /api/v1/whatsapp/number                          disconnect it
GET    /api/v1/whatsapp/conversations                   the conversations (search)
GET    /api/v1/whatsapp/conversations/:contact          one, and whether free text may go
GET    /api/v1/whatsapp/conversations/:contact/messages its messages, newest first
POST   /api/v1/whatsapp/conversations/:contact/messages { text } or { template, language, params }
GET    /api/v1/whatsapp/webhook                         Meta's check
POST   /api/v1/whatsapp/webhook                         messages and statuses, signed by Meta
```

To answer what arrives on its own (a bot, a support ticket), pass `onMessage` to
`WhatsAppWebhookModule.forRootAsync` in `modules/whatsapp/whatsapp.module.ts`, and do slow work in a
background job (`make:job`).
