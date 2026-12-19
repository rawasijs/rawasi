Node-only security helpers.

- **Outgoing URLs a person gives** (a webhook, an image to fetch): `assertSafeUrl(url)` first; it
  refuses private and local addresses (SSRF).
- **Secrets kept in the database** (a TOTP secret, a gateway key, ZATCA's key): `SecretBox`
  (AES-GCM, key rotation) seals them with a context; never store them plain.
- Passwords: `hashPassword` / `verifyPassword` (scrypt), `needsRehash`. Tokens: `generateToken`,
  keep only `hashToken(token)`, compare with `safeEqual`.
- Two-step sign-in: `generateTotpSecret`, `otpauthUrl`, `verifyTotp` (never accept a code twice).
- Uploaded bytes: `sniffFileType`, `detectAllowedType`, `imageSize`.
- **A download's name:** `contentDisposition(name)`, never `filename="${name}"` by hand (an Arabic
  letter makes Node throw `ERR_INVALID_CHAR`; a quote or line break breaks the header).
