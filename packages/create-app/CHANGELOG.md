# create-rawasi

## 0.18.0

### Minor Changes

- 2efa5e6: The starter gets the account basics, in the API, the web app and the phone app:
  
  - **Invitations by email:** an administrator (`users:create`) invites someone with a role; they get
    a one-time link (`APP_URL/invite#<token>`, valid 7 days, only its hash kept) where they write
    their name and choose their password, and are signed straight in. Pending invitations are listed
    on the people page, to send again (a new link) or cancel.
  - **Password reset:** a six-digit code to the account's email or Saudi mobile (`@rawasi/nest-auth`
    `OtpChallenges`: once, for a few minutes, a few tries), made and sent by a background job so the
    answer never says whether the account exists; a reset signs out everywhere. Codes typed in
    Arabic-Indic digits work. People get an optional, unique `mobile`.
  - **Two-step sign-in (TOTP):** setup with a QR code, turned on with a code, ten recovery codes shown
    once; the secret sealed with `SecretBox` (`ENCRYPTION_KEYS`), a code never accepted twice, five
    tries per person per five minutes. Sign-in answers `MFA_REQUIRED`, then takes `code`. An
    administrator can turn it off for someone who lost their phone (`twoFactor: false`).
  - **Signed-in devices:** every sign-in is a session (the refresh tokens' family, with the device's
    name); access tokens carry it and are refused the moment it ends. «حسابي» lists them, signs one
    out, or every other one; a password change signs out the other devices.
  - **Sending:** `@rawasi/notify` in the API: `EMAIL_DRIVER` (`smtp`, `resend`) and `SMS_DRIVER`
    (`unifonic`, `4jawaly`, `taqnyat`, `msegat`), bilingual templates; Mailpit in `docker-compose.yml`
    catches development emails, and the browser tests read the invitation from it.
  
  New settings: `ENCRYPTION_KEYS` (required), `APP_NAME`, `APP_URL`, `EMAIL_*`, `SMTP_*`,
  `RESEND_API_KEY`, `SMS_*`. `--title` also names the app in the API's emails (`APP_NAME`).

### Patch Changes

- @rawasi/make@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/make@0.17.0

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.

### Patch Changes

- Updated dependencies
  - @rawasi/make@0.16.0
