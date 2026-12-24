---
'create-rawasi': minor
'@rawasi/make': minor
---

What a list opens takes the page: every record in the admin has a full-width page at an address of its own, instead of a narrow pane at the side.

- **The starter's web app:**
  - Categories, redirects, messages, files, members, invitations, teams, roles, accounts, organizations: each opens at `/<list>/<id>` (and `/<list>/new`), so its link can be copied, a reload keeps it, and the way back leads to the list as it was left. Its fields use the page's width, with what is known about it beside them.
  - `components/records` is what they are made of, for a project's own screens too: `RecordsPage` (search, filters, paging, the publish switch, the order, Excel; each row a card on a phone), `OpenRecord` and `RecordPage`, `useRecord`, and the fields.
  - One bar saves a page (`SaveBar`): in sight while something is unsaved, at Ctrl S too, and leaving the page asks first.
  - What is set once in a while is on one page, «الإعدادات» (`layout/settings.ts`), and the menu keeps what is used every day.
  - A page that breaks is replaced by a message and a button, the menu still beside it; after a release, an open tab loads itself again when it needs a file that is gone.
  - Pickers search the API and load more as they are scrolled; ZATCA's exemption reasons are one of them.
- **The starter's API:** `GET /cms/redirects/{id}`, `GET /audit/entity-types` (the kinds of records in the log, named in Arabic: `entityLabel` in its entries), `GET /invoicing/invoices/exemption-reasons`.
- **`rawasi make:page`** writes the same: the list with every filter the module has, and a page for each record. A project made before this gets the screens in the shape it has. On the phone, the list of a module people only look at passes its lint.

A project made before keeps its screens as they are.
