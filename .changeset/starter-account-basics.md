---
'create-rawasi': minor
---

The starter gets the account basics, in the API, the web app and the phone app:

- **Invitations by email:** an administrator (`users:create`) invites someone with a role; they get
  a one-time link (`APP_URL/invite#<token>`, valid 7 days, only its hash kept) where they write
  their name and choose their password, and are signed straight in. Pending invitations are listed
  on the people page, to send again (a new link) or cancel.
- **Password reset:** a six-digit code to the account's email or Saudi mobile (`@rawasi/nest-auth`
  `OtpChallenges`: once, for a few minutes, a few tries), made and sent by a background job so the
  answer never says whether the account exists; a reset signs out everywhere. Codes typed in
  Arabic-Indic digits work. People get an optional, unique `mobile`.
- **Two-step sign-in (TOTP):** setup with a QR code (on the phone, a button opens the authenticator
  app itself), turned on with a code, ten recovery codes shown once (the phone shares them to keep);
  the secret sealed with `SecretBox` (`ENCRYPTION_KEYS`), a code never accepted twice, five tries per
  person per five minutes. Sign-in answers `MFA_REQUIRED`, then takes `code`. An administrator can
  turn it off for someone who lost their phone (`twoFactor: false`).
- **Signed-in devices:** every sign-in is a session (the refresh tokens' family, with the device's
  name); access tokens carry it and are refused the moment it ends. «حسابي» (the web's page, the
  phone's «المزيد» tab) lists them, signs one out, or every other one; a password change signs out
  the other devices.
- **Sending:** `@rawasi/notify` in the API: `EMAIL_DRIVER` (`smtp`, `resend`) and `SMS_DRIVER`
  (`unifonic`, `4jawaly`, `taqnyat`, `msegat`), bilingual templates; Mailpit in `docker-compose.yml`
  catches development emails, and the browser tests read the invitation from it.

New settings: `ENCRYPTION_KEYS` (required), `APP_NAME`, `APP_URL`, `EMAIL_*`, `SMTP_*`,
`RESEND_API_KEY`, `SMS_*`. `--title` also names the app in the API's emails (`APP_NAME`).
