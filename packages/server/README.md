# @rawasi/server

SSRF-safe URLs, `SecretBox`, tokens, TOTP, file type sniffing, image sizes, safe SVG files and download names.

```bash
pnpm add @rawasi/server
```

```ts
import {
  assertSafeUrl,
  safeFetch,
  SecretBox,
  generateToken,
  hashToken,
  verifyTotp,
  detectAllowedType,
  imageSize,
  isSvg,
  cleanSvg,
  contentDisposition,
} from '@rawasi/server';

await assertSafeUrl(userGivenUrl); // throws for private, loopback, metadata, http
// fetch for such an address: checked as its connection opens too (DNS rebinding), no redirect followed
const res = await safeFetch(userGivenUrl, { method: 'POST', headers, body, signal });
const box = new SecretBox({ keys: { k1: env.KEY_1 }, currentKeyId: 'k1' });
const sealed = box.seal(providerKey, `integration:${id}`);
const token = generateToken('pk'); // show once; store hashToken(token)
verifyTotp(secret, code, now, { lastUsedStep }); // returns the step, or null
detectAllowedType(bytes, ['image/png', 'application/pdf']); // by content, never the client's MIME
imageSize(bytes); // { width, height } from a JPEG (EXIF turn included), PNG, GIF or WebP header
if (isSvg(bytes)) cleanSvg(bytes); // { body, width, height }: written again as a drawing alone; throws SvgUnreadableError
// an Arabic name survives (filename*=UTF-8''…); by hand, Node throws ERR_INVALID_CHAR
res.setHeader('Content-Disposition', contentDisposition('فاتورة INV-1.pdf'));
```

A site rendered on a server makes its visitors' calls, so to the API they all come from one address.
With a key the two servers share, the site says whose call each is, and a rate limit is each visitor's:

```ts
import { addressKey, visitorHeaders, visitorOf } from '@rawasi/server';

// The site's server, with the visitor's own request (`proxyHops: 2` behind a CDN too):
await fetch(`${API_URL}/site/messages`, {
  method: 'POST',
  headers: visitorHeaders(request, KEY),
  body,
});
// The API, in its throttler's `getTracker`: anyone without the key is themselves, whatever they write.
const { ip, userAgent } = visitorOf(req, KEY);
addressKey(ip); // what to count by: an IPv6 as its /64, which one customer has whole
// `namedVisitor`: null unless the site named one
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
