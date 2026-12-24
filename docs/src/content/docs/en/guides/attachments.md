---
title: Attachments
description: PDFs and images on any record, on every generated record page.
---

A project made with attachments (the `attachments` feature: on by default, or `pnpm rawasi add
attachments` later) lets people attach files to any record: an invoice's PDF, a unit's photos, a
contract's scan.

## What people see

Every record's page `make:page` writes shows, once it is saved, its files beside its fields: the newest
first, who attached each and its size, a button to attach another, download and delete. The same
`<Attachments entityType="invoices" entityId={row.id} />` (`apps/web/src/components`) goes on any
other screen.

## What is checked

- **The type from the bytes:** PDFs and images (JPEG, PNG, WebP, GIF) only, whatever the file's
  name or the browser says. An HTML page renamed `.pdf` is refused (`FILE_TYPE_NOT_ALLOWED`).
- **The size:** up to `MEDIA_MAX_MB` (10 by default; `FILE_TOO_LARGE`), and 50 files a record
  (`ATTACHMENTS_TOO_MANY`).
- **The record's kind:** a resource of the permission catalog (`invoices`).
- **Who:** `attachments:view` lists and downloads, `attachments:create` attaches,
  `attachments:delete` deletes. With organizations, each organization's files are its own.
- **Downloads** go through the API with the session, never a public link, with a header that stops
  a browser running the file as a page.

## Where the files go

`STORAGE_DRIVER`: a folder (`local`, `STORAGE_DIR`; a Docker volume in production) or any
S3-compatible bucket (`s3`: AWS, Cloudflare R2, MinIO; `S3_*`), the same as the CMS's media. With
the activity log, each file added or removed is recorded on its record.

## The API

```text
GET    /api/v1/attachments?entityType=invoices&entityId=…   a record's files
POST   /api/v1/attachments                                   multipart: file, entityType, entityId
GET    /api/v1/attachments/:id/file                          the file
DELETE /api/v1/attachments/:id
```
