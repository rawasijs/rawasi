Pure TypeScript, used by the API, the web and the phone alike: import it, never copy it.

- **Money is integer halalas** (`Halalas`), VAT-inclusive, 15% (`VAT_RATE_BPS`). Never a float in a
  calculation. `toHalalas('149.50')` parses what a person typed (null when it is not money),
  `vatOf(inclusive)` is the VAT inside a total, `toDecimalString` writes `149.50` for an API that
  wants decimals, `formatMoney(halalas, locale)` shows it, `amountInWords` writes it out.
- **Time:** instants are ISO UTC; people read them in Asia/Riyadh (`BUSINESS_TIMEZONE`).
  `businessToday(now)` is today's civil date there (`YYYY-MM-DD`); `addCivilDays`,
  `civilDaysBetween`, `addWorkingDays`/`countWorkingDays` with `saudiHolidays` for business days.
  Never `new Date()` inside logic: pass `now` in. Gregorian calendar and Latin digits in Arabic too.
- **Lists:** answer `paginated(rows, total, page, limit)`: `{ data, meta: { total, page, limit,
totalPages } }`, page 1-based, limit 20 (max 100); lookups 15 with `search` and `includeIds`.
- **Errors:** `BASE_ERROR_CODES` are extended by the project's own, SCREAMING_SNAKE_CASE, added and
  never renamed. Clients branch on `errors[].code` (`findError`, `fieldErrors`), never on messages.
- **Permissions:** `resource:action`, lowercase, kebab-case resource; `catalogKeys`,
  `crudPermissions`, `createCan` for a screen's checks.
- **Saudi data:** `normalizeSaudiMobile` (stored as `+966…`), national ID / Iqama and IBAN checks,
  `zatcaQr` (phase-1 QR), `formatSequence` for numbers like `INV-2027-000001`, `normalizeArabic`
  for search.
