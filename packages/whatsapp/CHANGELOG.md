# @rawasi/whatsapp

## 0.37.0

### Patch Changes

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

- 9c10c9b: `@rawasi/nest-whatsapp` serves several business numbers (one per organization): the 24 hours are
  counted per number (`WhatsAppStore.lastInboundAt(contact, phoneNumberId)`), the inbox and a thread
  read one number (`conversations({ phoneNumberId })`, `thread(contact, { phoneNumberId })`),
  `defaultPhoneNumberId` is optional when every send names its `from`, and `inbox: false` keeps only
  the webhook routes for a project serving its own inbox. Existing stores keep working: the new
  parameters are optional. Both packages ship `ai/guidelines.md`.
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
