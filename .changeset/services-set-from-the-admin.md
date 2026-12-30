---
'create-rawasi': minor
---

Email, SMS and the payment gateway set from the admin, and tried before anyone counts on them.

- **«خدمات التطبيق»** in the app's settings (`/platform/integrations`, permission `integrations`; changed by people, not API keys): the email server or Resend; Unifonic, 4Jawaly, Taqnyat or Msegat; Tap, PayTabs or Moyasar. Each is asked for what it needs. Keys are kept encrypted (`ENCRYPTION_KEYS`) and never shown again, and what is saved is used at once, with no restart.
- **A real test:** email and SMS send a message to whoever pressed the button, and the gateway is asked whether it takes the keys, with what is typed and not saved yet too. What went wrong is said in words.
- **What is on the server stays:** `EMAIL_DRIVER`, `SMS_DRIVER` and `PAYMENT_DRIVER` are used until a provider is set in the admin, and again once it is removed there. A project updated to this version changes nothing by itself.
- **A gateway may be changed:** payments on their way at the one before are still followed there, and its webhooks taken. A card kept there is not charged again: that renewal is paid by link.
- **`none` for email and SMS:** the API starts in production before email is set up, and each message is logged as not sent.
- **To change in your own code:** `PAYMENT_GATEWAY` is now `PAYMENT_GATEWAYS`, asked at each use: `(await gateways.current()).createPayment(…)`.
