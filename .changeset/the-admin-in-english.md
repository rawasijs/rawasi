---
'create-rawasi': minor
'@rawasi/make': minor
---

The admin (`apps/web`) in English too: whoever wants it chooses it from the look menu or the sign-in page, on their own device. Its direction, dates, amounts, icons and the API's messages turn with it; what people wrote stays as it is. Arabic is still what it opens in, and the phone app is in Arabic.

- The words are in `packages/strings/src/en.ts`, beside `ar.ts`: TypeScript and a test say when one is missing. They are fetched only by whoever reads English.
- `make:page` writes a module's words in both files, the English from its fields' names. A project made before has the Arabic file alone, and `make:page` goes on as it did there.
