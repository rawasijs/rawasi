# @rawasi/webhooks

## 0.37.0

### Patch Changes

- 7ce4c38: Webhooks: your other systems told of what happens, a new optional feature of the starter (`webhooks`; add it with `pnpm rawasi add webhooks`).
  
  - **In the settings,** the team writes a system's address and picks what it is told of. Each delivery is signed, tried again for 15 hours, and kept a month with how it was answered. A system that fails 20 times in a row is turned off, and whoever added it is told.
  - **What there is to be told of:** payment links paid and refunded, approvals decided, invoices issued, and every generated module's records: `make:module` writes it into new ones. A module of your own joins with `WEBHOOKS`' `kind` and `happened`. Ids and statuses go out, never a person's name, mobile or email.
  - `@rawasi/webhooks` ships its guidelines for AI coding tools, and `rawasi ai:install` writes a `rawasi-webhook` skill.
- @rawasi/server@0.37.0

## 0.36.0

### Patch Changes

- Updated dependencies [6dffddc]
  - @rawasi/server@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [389ada2]
  - @rawasi/server@0.35.0

## 0.34.0

### Patch Changes

- @rawasi/server@0.34.0

## 0.33.0

### Patch Changes

- @rawasi/server@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/server@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/server@0.32.0

## 0.31.0

### Patch Changes

- @rawasi/server@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/server@0.30.0

## 0.29.0

### Patch Changes

- @rawasi/server@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/server@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/server@0.27.0

## 0.26.0

### Patch Changes

- Updated dependencies [30ad3f9]
  - @rawasi/server@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/server@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/server@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/server@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/server@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/server@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/server@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [8ac78a6]
  - @rawasi/server@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/server@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/server@0.17.0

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
  - @rawasi/server@0.16.0
