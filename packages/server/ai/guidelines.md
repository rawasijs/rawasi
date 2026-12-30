Node-only security helpers.

- **Outgoing URLs a person gives** (a webhook, an image to fetch): `assertSafeUrl(url)` first; it
  refuses private and local addresses (SSRF).
- **Secrets kept in the database** (a TOTP secret, a gateway key, ZATCA's key): `SecretBox`
  (AES-GCM, key rotation) seals them with a context; never store them plain.
- Passwords: `hashPassword` / `verifyPassword` (scrypt), `needsRehash`. Tokens: `generateToken`,
  keep only `hashToken(token)`, compare with `safeEqual`.
- Two-step sign-in: `generateTotpSecret`, `otpauthUrl`, `verifyTotp` (never accept a code twice).
- Uploaded bytes: `sniffFileType`, `detectAllowedType`, `imageSize`. An SVG has no bytes that name it:
  `isSvg`, then store what `cleanSvg` returns, never the file itself (it can carry script).
- **A download's name:** `contentDisposition(name)`, never `filename="${name}"` by hand (an Arabic
  letter makes Node throw `ERR_INVALID_CHAR`; a quote or line break breaks the header).
- **A call the site's server makes for a visitor:** `visitorHeaders(request, key)` on the site,
  `visitorOf(req, key)` in the API (the shared key is a setting of both). Never read
  `X-Forwarded-For` or a header of your own to know who calls: anyone can write one.
