---
'create-rawasi': minor
---

Signing in with a fingerprint, a face or the device's lock (passkeys), in the web app.

- Each person adds their device under «حسابي» after their password, names and removes it there, and signs in from the sign-in page with nothing typed. The device checks who holds it, so it stands for the password and the two-step code. Up to 20 each.
- They are bound to the web app's address (`APP_URL`): a page that looks like it gets nothing. Only the public half is kept. The phone app signs in with the password as before.
- `POST /auth/passkeys/sign-in/options`, `POST /auth/passkeys/sign-in`, and a person's own under `/auth/passkeys`; two new tables, `passkeys` and `passkey_challenges`. New codes `PASSKEY_REFUSED` and `PASSKEY_LIMIT`.
