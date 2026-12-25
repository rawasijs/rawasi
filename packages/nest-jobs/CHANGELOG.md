# @rawasi/nest-jobs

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
