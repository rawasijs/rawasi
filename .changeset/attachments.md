---
'create-rawasi': minor
'@rawasi/make': minor
---

Attachments, a feature of the starter (`attachments`, in the wizard or `pnpm rawasi add
attachments`): PDFs and images on any record of the app (a resource of the permission catalog),
their type read from their bytes, up to `MEDIA_MAX_MB` and 50 a record, kept in `STORAGE_DRIVER`,
downloaded through the API with the session (`attachments:view|create|delete`; each organization
its own; recorded in the activity log). The web's `<Attachments>` lists, attaches, downloads and
deletes, and `make:page` puts it in every generated form once its record is saved. The storage
moves to `apps/api/src/storage`, shared with the CMS; a file's Arabic name arrives intact.
create-rawasi keeps what several features share while any of them is chosen, and settles feature
blocks in migrations.
