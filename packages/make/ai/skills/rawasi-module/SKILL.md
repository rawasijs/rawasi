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
   pnpm rawasi make:module invoices --fields "number:string amount:money dueDate:date? status:enum:draft|sent|paid customerId:ref:customers" --label-ar "الفواتير"
   ```

   Types: `string text int money boolean date datetime uuid mobile`, `<name>Id:ref:<module>`,
   `<name>:enum:a|b|c`; `?` makes a field optional. Money is integer halalas.

3. **Apply and type it:** `pnpm db:migrate`, then `pnpm api:types`.
4. **Generate the screens:** `pnpm rawasi make:page invoices --labels-ar "number=رقم الفاتورة, …"`.
5. **Add the rules** in the generated service (never the controller): checks that answer with an
   `AppError` and a new code in `common/error-codes.ts`, transactions through the repository, the
   activity log entry if the project has one. Keep every query filtered by the organization when
   the project has organizations.
6. **Test the rules:** a case in the service spec for each rule, and the e2e spec's routes (200,
   401, 403, 400, 404, and another organization seeing nothing).
7. `pnpm verify` must pass. If the module was a mistake: `pnpm rawasi remove:module invoices`.
