# @rawasi/server

SSRF-safe URLs, `SecretBox`, tokens, TOTP, file type sniffing and image sizes.

```bash
pnpm add @rawasi/server
```

```ts
import {
  assertSafeUrl,
  SecretBox,
  generateToken,
  hashToken,
  verifyTotp,
  detectAllowedType,
  imageSize,
} from '@rawasi/server';

await assertSafeUrl(userGivenUrl); // throws for private, loopback, metadata, http
const box = new SecretBox({ keys: { k1: env.KEY_1 }, currentKeyId: 'k1' });
const sealed = box.seal(providerKey, `integration:${id}`);
const token = generateToken('pk'); // show once; store hashToken(token)
verifyTotp(secret, code, now, { lastUsedStep }); // returns the step, or null
detectAllowedType(bytes, ['image/png', 'application/pdf']); // by content, never the client's MIME
imageSize(bytes); // { width, height } from a JPEG (EXIF turn included), PNG, GIF or WebP header
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
