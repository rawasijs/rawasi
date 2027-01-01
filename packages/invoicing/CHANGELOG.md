# @rawasi/invoicing

## 0.38.0

### Patch Changes

- @rawasi/accounting@0.38.0
  - @rawasi/pdf@0.38.0
  - @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/accounting@0.37.0
  - @rawasi/pdf@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/accounting@0.36.0
  - @rawasi/pdf@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0
  - @rawasi/accounting@0.35.0
  - @rawasi/pdf@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
  - @rawasi/accounting@0.34.0
  - @rawasi/pdf@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0
  - @rawasi/accounting@0.33.0
  - @rawasi/pdf@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/accounting@0.32.1
  - @rawasi/pdf@0.32.1
  - @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/accounting@0.32.0
  - @rawasi/pdf@0.32.0
  - @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0
  - @rawasi/accounting@0.31.0
  - @rawasi/pdf@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0
  - @rawasi/accounting@0.30.0
  - @rawasi/pdf@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0
  - @rawasi/accounting@0.29.0
  - @rawasi/pdf@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/accounting@0.28.0
  - @rawasi/pdf@0.28.0
  - @rawasi/shared@0.28.0

## 0.27.0

### Minor Changes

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

### Patch Changes

- Updated dependencies [57d2269]
  - @rawasi/pdf@0.27.0
  - @rawasi/accounting@0.27.0
  - @rawasi/shared@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0
  - @rawasi/accounting@0.26.0
  - @rawasi/pdf@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/accounting@0.25.0
  - @rawasi/pdf@0.25.0
  - @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/accounting@0.24.0
  - @rawasi/pdf@0.24.0
  - @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/accounting@0.23.0
  - @rawasi/pdf@0.23.0
  - @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/accounting@0.22.0
  - @rawasi/pdf@0.22.0
  - @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/accounting@0.21.0
  - @rawasi/pdf@0.21.0
  - @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/accounting@0.20.0
  - @rawasi/pdf@0.20.0
  - @rawasi/shared@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0
  - @rawasi/accounting@0.19.0
  - @rawasi/pdf@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/accounting@0.18.0
  - @rawasi/pdf@0.18.0
  - @rawasi/shared@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/accounting@0.17.0
  - @rawasi/pdf@0.17.0
  - @rawasi/shared@0.17.0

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

### Patch Changes

- Updated dependencies
  - @rawasi/accounting@0.16.0
  - @rawasi/pdf@0.16.0
  - @rawasi/shared@0.16.0
