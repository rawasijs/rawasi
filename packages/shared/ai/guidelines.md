Pure TypeScript, used by the API, the web and the phone alike: import it, never copy it.

- **Money is integer halalas** (`Halalas`), VAT-inclusive, 15% (`VAT_RATE_BPS`). Never a float in a
  calculation. `toHalalas('149.50')` parses what a person typed (null when it is not money),
  `vatOf(inclusive)` is the VAT inside a total, `toDecimalString` writes `149.50` for an API that
  wants decimals, `formatMoney(halalas, locale)` shows it, `amountInWords` writes it out.
- **Time:** instants are ISO UTC; people read them in Asia/Riyadh (`BUSINESS_TIMEZONE`).
  `businessToday(now)` is today's civil date there (`YYYY-MM-DD`); `addCivilDays`,
  `civilDaysBetween`, `addWorkingDays`/`countWorkingDays` with `saudiHolidays` for business days.
  Never `new Date()` inside logic: pass `now` in. Gregorian calendar and Latin digits in Arabic too.
  A Hijri date is stored as its civil date: `parseHijri(text)` reads what a person typed (null when it
  is not one), `fromHijri` gives the date to keep, `formatHijri` shows it.
- **Lists:** answer `paginated(rows, total, page, limit)`: `{ data, meta: { total, page, limit,
totalPages } }`, page 1-based, limit 20 (max 100); lookups 15 with `search` and `includeIds`.
- **Errors:** `BASE_ERROR_CODES` are extended by the project's own, SCREAMING_SNAKE_CASE, added and
  never renamed. Clients branch on `errors[].code` (`findError`, `fieldErrors`), never on messages.
- **Permissions:** `resource:action`, lowercase, kebab-case resource; `catalogKeys`,
  `crudPermissions`, `createCan` for a screen's checks.
- **Saudi data:** `normalizeSaudiMobile` (stored as `+966…`; `normalizePhone` where people of other
  countries write too: a site's forms), national ID / Iqama and IBAN checks,
  `zatcaQr` (phase-1 QR), `formatSequence` for numbers like `INV-2027-000001`.
- **Arabic search:** never `contains … mode: 'insensitive'` on Arabic text. Keep a `search_text`
  column the database generates, with `rawasi_search_key(…)` in Postgres (`SEARCH_KEY_SQL`, in a
  migration) or the expression `mysqlSearchKey(…)` writes in MySQL and MariaDB, and
  match `contains: searchKey(q)`: «احمد» finds «أحمد», «سياره» finds «السيّارة». `cleanText` for
  what people paste (direction marks, zero-width spaces, a PDF's letter shapes), `latinNumeric` for
  typed numbers. A name searched in the other language («محمد» from "Mohammed"), a person's initials or
  English spelling, and text whose encoding broke are `@rawasi/arabic`'s: add it, never write them.
- **Arabic order:** never a plain `.sort()` on names: `sort(compareArabic)`. In Postgres, name
  columns lists sort by take `COLLATE rawasi_ar` (`ARABIC_COLLATION_SQL`). Counts in server text:
  `formatCount(n, forms)` («3 أيام», «11 يومًا»); cutting text: `truncateText` for what people read,
  `cutText` for a column or a log, never `slice` (half an emoji is refused by the database).
