---
'@rawasi/shared': minor
'@rawasi/nest-common': minor
'@rawasi/marketing': patch
---

A mobile from any country: `normalizePhone` keeps a Saudi one as `normalizeSaudiMobile` does and takes any other written with its code (`+971 50 123 4567`, `00971…`), and `@IsPhone()` checks and stores it so in a DTO. `@rawasi/marketing/server` reads visitors' numbers with it, so a platform is told of a visitor from another country by the right number. `whatsappNumber` gives the `wa.me` number of another country’s number too, not of a Saudi mobile only.
