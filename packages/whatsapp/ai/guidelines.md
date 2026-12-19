The WhatsApp Cloud API, without Nest (use `@rawasi/nest-whatsapp` in a Nest app).

- `new WhatsAppClient({ phoneNumberId, accessToken, apiVersion })`: `sendText`, `sendTemplate`,
  `sendMedia`, `sendChoices` (buttons or a list, `INTERACTIVE_LIMITS`), `markRead`.
- `parseWebhook(body)` gives normalized messages and statuses; check the body first with
  `verifyWebhookSignature(rawBody, header, appSecret)`, and answer Meta's check with
  `verifySubscription`.
- `canReplyFreely(lastInboundAt, now)`: free text only within 24 hours of the customer's last
  message; a template otherwise. `isNewerStatus` keeps statuses moving forward.
- A `WhatsAppError` never carries the token or the body; `retriable` for throttling and faults.
- Media is downloaded only from Meta's hosts (`downloadMedia`).
