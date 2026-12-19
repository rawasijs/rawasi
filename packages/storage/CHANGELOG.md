# @rawasi/storage

## 0.31.0

### Patch Changes

- @rawasi/server@0.31.0

## 0.30.0

### Patch Changes

- 85167cc: Arabic order, counts and cuts, and Arabic download names.
  
  - `@rawasi/shared`:
    - `compareArabic` (9 before 10, «أحمد» beside «احمد», Arabic before Latin) and `ARABIC_COLLATION_SQL`, the `rawasi_ar` collation for Postgres.
    - `arabicPlural` and `formatCount` («3 أيام», «11 يومًا») without Intl.PluralRules, which Hermes lacks.
    - `truncateText`, which never parts a letter from its tashkeel or splits an emoji.
  - `@rawasi/server`: `contentDisposition`, moved down from `@rawasi/storage` (which re-exports it).
  - `@rawasi/make`:
    - A module's `string` columns sort with `rawasi_ar`.
    - Its migration creates the collation and the search function itself (both safe to repeat), so a project started before them still migrates.
  - The starter:
    - Account, role, organization, team, category and title columns sort with `rawasi_ar`.
    - The invoice downloads use `contentDisposition`.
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

- 30ad3f9: `rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
  own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
  features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
  instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
  installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
  which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.
  
  Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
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
