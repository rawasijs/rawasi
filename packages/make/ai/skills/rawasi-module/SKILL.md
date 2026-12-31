---
name: rawasi-module
description: Add a new business feature (a resource with its table, API routes, permissions and screens) to this Rawasi project. Use when asked to add, build or scaffold a module, an entity, a table with screens, or CRUD for something (invoices, customers, units, tasks…).
---

# A new module, the Rawasi way

Never write a module by hand: generate it, then add its business rules.

1. **Name it:** plural, kebab-case (`invoices`, `invoice-items`). Make the modules it points at
   first (`customers` before `invoices`).
2. **Generate the API side** from the project root:

   ```bash
   pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? status:enum:draft|sent|paid customerId:ref:customers" --label-ar "الفواتير" --labels-ar "number=رقم الفاتورة, status.draft=مسودة"
   ```

   Types: `string name text int money boolean date datetime uuid mobile`, `<name>Id:ref:<module>`,
   `<name>:enum:a|b|c`; `?` makes a field optional. Money is integer halalas. `name` is for a
   person's or a company's, so the search finds it in either language; a `string` called `name`,
   `nameEn` or `customerName` is one already (`driver:name` is not known by what it is called).
   With the `places` feature, where something is or someone comes from points at the seed's own:
   `cityId:ref:cities`, `regionId:ref:regions`, `nationalityId:ref:countries`.

3. **Apply and type it:** `pnpm db:migrate`, then `pnpm api:types`. A field added later: change the
   model in `apps/api/prisma/schema.prisma`, and `pnpm db:migrate` writes its migration in the
   project's own database's SQL (what each database does its own way: «The database» in
   `apps/api/CLAUDE.md`).
4. **Generate the screens:** `pnpm rawasi make:page invoices` (the labels above are used; the rest
   are listed to write). On the web that is the list and a full-width page for each record
   (`/invoices/new`, `/invoices/:id`): what a screen lacks is added to those two, in the parts of
   `apps/web/src/components/records`. With the `spreadsheets` feature the list exports and imports already: a
   field added later gets its line in `<module>.sheet.ts`, and a rule of `create()` that is not in
   the DTO does not run on imported rows (put it in the DTO or a database constraint).
5. **Add the rules** in the generated service (never the controller): checks that answer with an
   `AppError` and a new code in `common/error-codes.ts`, transactions through the repository, the
   activity log entry if the project has one. Keep every query filtered by the organization when
   the project has organizations. With the `follow-ups` feature, a record someone goes back to (a
   booking, a quotation) joins them (the `rawasi-follow-up` skill) rather than keep who has it and a
   next call of its own; with `approvals`, one that others must agree to first (an expense, a discount)
   asks through `APPROVALS` (the `rawasi-approval` skill), never an `approved_by` of its own; with
   `payment-links`, one that a customer pays for asks through `PAYMENT_LINKS` (`rawasi-payment-link`),
   never a gateway of its own; with `marketing`, one that adverts bring joins the report
   (`rawasi-marketing`).
6. **Test the rules:** a case in the service spec for each rule, and the e2e spec's routes (200,
   401, 403, 400, 404, and another organization seeing nothing). Records for a test come from the
   module's factory (step 7), never written whole by hand: `invoices.make({ organizationId, status: 'paid' })`,
   `invoices.many(30, { organizationId })`.
7. **Look at it with data:** `pnpm db:demo` adds its made-up rows in Arabic, from the factory in
   `apps/api/prisma/demo/modules/<module>.ts`. Each value was chosen by its field's name: make them
   what these screens should show (@rawasi/seed), and follow every change to the module's fields. A
   table written by hand gets its own with `pnpm rawasi make:factory <table>`.
8. `pnpm verify` must pass. If the module was a mistake: `pnpm rawasi remove:module invoices`.
