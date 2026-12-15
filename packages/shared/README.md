# @rawasi/shared

Money, formatting, dates, Hijri, Arabic text, Saudi mobiles, ZATCA QR, national address, dashboard periods, contact matching, permissions, messages, contracts.

```bash
pnpm add @rawasi/shared
```

```ts
import {
  toHalalas,
  formatMoney,
  vatOf,
  formatDate,
  normalizeSaudiMobile,
  createCan,
  zatcaQr,
} from '@rawasi/shared';

toHalalas('149.50'); // 14950  (parsed as text: no float errors)
formatMoney(14950, 'ar'); // "149.50 ر.س."  (Latin digits)
vatOf(11500); // 1500 (the 15% inside an inclusive total)
formatDate('2026-12-14T21:30:00Z', 'en'); // "15 December 2026" (read in Asia/Riyadh)
normalizeSaudiMobile('٠٥٥ ١٢٣ ٤٥٦٧'); // "+966551234567"
createCan(user.permissions).can('tasks:update');
zatcaQr({ sellerName, vatNumber, timestamp, totalWithVat: 115000, vatTotal: 15000 }); // base64 for the QR
```

Also: `formatCivilDate`, `businessInstant`, `toHijri`/`formatHijri`, `normalizeArabic` (search),
`allocate` (split money without losing a halala), `formatSequence` (`INV-2026-000123`),
`distanceKm`, `paginated`, `BASE_ERROR_CODES`, `COMMON_MESSAGES` (ar/en UI words and error texts),
`validateNationalAddress` / `formatNationalAddress`, `resolvePeriod('lastMonth', now)` +
`previousPeriod` + `percentChange` (dashboards, in Riyadh time), `contactMatchKeys` and
`normalizeEmail` (finding duplicate customers and leads).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
