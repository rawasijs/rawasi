# @rawasi/pdf

## 0.38.0

No changes in this release.

## 0.37.0

No changes in this release.

## 0.36.0

No changes in this release.

## 0.35.0

No changes in this release.

## 0.34.0

No changes in this release.

## 0.33.0

No changes in this release.

## 0.32.1

No changes in this release.

## 0.32.0

No changes in this release.

## 0.31.0

No changes in this release.

## 0.30.0

No changes in this release.

## 0.29.0

No changes in this release.

## 0.28.0

No changes in this release.

## 0.27.0

### Patch Changes

- 57d2269: Tax invoices as PDF, and by email:
  
  - `@rawasi/notify`: `attachments` on `notify` (email only), sent by Resend and SMTP.
  - `@rawasi/invoicing`: `title` prints another document (a credit note) in the invoice's layout.
  - `@rawasi/invoicing` and `@rawasi/pdf` ship their AI guidelines.
  
  The starter:
  
  - `GET /invoicing/invoices/:id/pdf` (Arabic and English, the figures it was issued with). It needs
    Chromium, `PDF_CHROMIUM_PATH`, which the API's image now carries with an Arabic font.
  - The `send-tax-invoice` job emails a document with its PDF. It goes at once to the buyer's email
    on the invoice, or to any address with `POST /:id/send`. A standard invoice goes only once ZATCA
    has cleared it.
  - The web app downloads the PDF and sends the invoice.

## 0.26.0

No changes in this release.

## 0.25.0

No changes in this release.

## 0.24.0

No changes in this release.

## 0.23.0

No changes in this release.

## 0.22.0

No changes in this release.

## 0.21.0

No changes in this release.

## 0.20.0

No changes in this release.

## 0.19.0

No changes in this release.

## 0.18.0

No changes in this release.

## 0.17.0

No changes in this release.

## 0.16.0

### Minor Changes

- First release as Rawasi, public on npm under the MIT license.
  
  **Breaking, for projects that used these packages before:** the packages are `@rawasi/*`; the
  starter's CLI is `create-rawasi` (`npm create rawasi@latest my-app`); the generator's command is
  `rawasi` (`pnpm rawasi make:module …`, `make:page`, `make:job`, `remove:module`, `vendor`), and
  the marker comments it writes at are `// rawasi:…`. Rename the imports, the scripts and the marker
  comments to move a project over.
  
  Installs need no registry token or `.npmrc`: the starter's Dockerfile and CI no longer take one,
  and `rawasi vendor` stays for keeping the packages in a repository instead.
