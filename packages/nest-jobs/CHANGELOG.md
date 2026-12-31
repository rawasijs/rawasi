# @rawasi/nest-jobs

## 0.37.0

### Patch Changes

- @rawasi/nest-common@0.37.0
  - @rawasi/shared@0.37.0

## 0.36.0

### Minor Changes

- 3030723: Backups that are really tried, and a word when something breaks.
  
  - **Backups** (`deploy/`): every night the database (PostgreSQL, MySQL or MariaDB) and the uploaded files, the last 7 days and 4 weeks kept, and once a week one is restored into a database of its own to know that it works. `pnpm prod:backup`, `pnpm prod:backups` and `pnpm prod:restore <name>`. With `BACKUP_S3_*` in `deploy/.env`, each goes to any S3 too, encrypted with `BACKUP_PASSWORD` (`pnpm prod:init` makes one; a project made before adds it by hand).
  - **Problems** (`modules/problems`, `/platform/problems`, `problems:view` and `update`): unexpected errors of the API, jobs that failed for good, pages of the web app that broke, backups that failed or are late, a disk nearly full. Each is kept once with how often it was met and nothing of what the person sent; the staff are told by email and in the app once, and again when it comes back after «resolved».
  - `setupApp`'s (and `AllExceptionsFilter`'s) `onError` hears of every answer of 500 and above, with the route as declared; a `JobRun` has its `cause`.
  - The notifications a person may turn off offer the staff's own only to those who are sent them.
  - `deploy/Caddyfile.one-domain` no longer keeps the starter's markers in a project.

### Patch Changes

- Updated dependencies [3030723]
  - @rawasi/nest-common@0.36.0
  - @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0
  - @rawasi/nest-common@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0
  - @rawasi/nest-common@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0
  - @rawasi/nest-common@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/nest-common@0.32.1
  - @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/nest-common@0.32.0
  - @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0
  - @rawasi/nest-common@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0
  - @rawasi/nest-common@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0
  - @rawasi/nest-common@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/nest-common@0.28.0
  - @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

- @rawasi/nest-common@0.27.0
  - @rawasi/shared@0.27.0

## 0.26.0

### Patch Changes

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
- Updated dependencies [30ad3f9]
  - @rawasi/shared@0.26.0
  - @rawasi/nest-common@0.26.0

## 0.25.0

### Patch Changes

- @rawasi/nest-common@0.25.0
  - @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/nest-common@0.24.0
  - @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/nest-common@0.23.0
  - @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/nest-common@0.22.0
  - @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/nest-common@0.21.0
  - @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/nest-common@0.20.0
  - @rawasi/shared@0.20.0

## 0.19.0

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0
  - @rawasi/nest-common@0.19.0

## 0.18.0

### Patch Changes

- @rawasi/nest-common@0.18.0
  - @rawasi/shared@0.18.0

## 0.17.0

### Patch Changes

- @rawasi/nest-common@0.17.0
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
  - @rawasi/nest-common@0.16.0
  - @rawasi/shared@0.16.0
