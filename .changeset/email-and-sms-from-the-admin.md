---
'create-rawasi': minor
---

Email and SMS set from the admin, and tried before anyone counts on them.

- **«البريد والرسائل»** in the app's settings (`/platform/sending`, permission `sending`, for people and not API keys): the email server or Resend, and Unifonic, 4Jawaly, Taqnyat or Msegat for text messages, each asked for what it needs. Keys are kept encrypted (`ENCRYPTION_KEYS`) and never shown again, and what is saved is used from the next message, with no restart.
- **A real test:** it sends a message to whoever pressed the button, with what is typed and not saved yet too, and says in words what went wrong.
- **What is on the server stays:** `EMAIL_DRIVER` and `SMS_DRIVER` are used until a provider is set in the admin, and again once it is removed there. A project updated to this version changes nothing by itself.
- **`none` for both drivers:** the API starts in production before email is set up, and each message is logged as not sent.
