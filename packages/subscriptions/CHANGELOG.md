# @rawasi/subscriptions

## 0.38.0

### Patch Changes

- @rawasi/shared@0.38.0

## 0.37.0

### Patch Changes

- @rawasi/shared@0.37.0

## 0.36.0

### Patch Changes

- @rawasi/shared@0.36.0

## 0.35.0

### Patch Changes

- Updated dependencies [dbb53c5]
- Updated dependencies [ea0e800]
  - @rawasi/shared@0.35.0

## 0.34.0

### Patch Changes

- Updated dependencies [73f426c]
  - @rawasi/shared@0.34.0

## 0.33.0

### Patch Changes

- Updated dependencies [3ded8b3]
- Updated dependencies [3ded8b3]
  - @rawasi/shared@0.33.0

## 0.32.1

### Patch Changes

- @rawasi/shared@0.32.1

## 0.32.0

### Patch Changes

- @rawasi/shared@0.32.0

## 0.31.0

### Patch Changes

- Updated dependencies [b407afd]
  - @rawasi/shared@0.31.0

## 0.30.0

### Patch Changes

- Updated dependencies [85167cc]
  - @rawasi/shared@0.30.0

## 0.29.0

### Patch Changes

- Updated dependencies [ad5c23e]
- Updated dependencies [1e4c12c]
  - @rawasi/shared@0.29.0

## 0.28.0

### Patch Changes

- @rawasi/shared@0.28.0

## 0.27.0

### Patch Changes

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

## 0.25.0

### Patch Changes

- @rawasi/shared@0.25.0

## 0.24.0

### Patch Changes

- @rawasi/shared@0.24.0

## 0.23.0

### Patch Changes

- @rawasi/shared@0.23.0

## 0.22.0

### Patch Changes

- @rawasi/shared@0.22.0

## 0.21.0

### Patch Changes

- @rawasi/shared@0.21.0

## 0.20.0

### Patch Changes

- @rawasi/shared@0.20.0

## 0.19.0

### Minor Changes

- 89431ad: New package: subscriptions for a SaaS, pure and in halalas. Plans with monthly and yearly prices
  per unit, trial days, features and limits; `subscribe` (`incomplete` with the first invoice, or
  `trialing`); periods on the anchor's day of the month (the 31st falls back to the month's last
  day); `dueAction` and `renew` with the next period's invoice lines (VAT inside), a waiting change
  applied and a cancelled one ended; `paymentSucceeded` and `paymentFailed` (a failed renewal is
  tried again after 1, 3 and 7 days, then canceled); `changePlan` (a dearer choice starts at once,
  the days left given back on the old one and charged on the new; a cheaper one or another
  interval waits for the period's end); `cancel` and `resume`; discounts per period;
  `paymentDeferred` (a charge the gateway did not take is tried again the next day, counting
  nothing); `hasAccess`, `hasFeature`, `limitOf`; `SubscriptionError` codes.

### Patch Changes

- Updated dependencies [b5ebdd1]
- Updated dependencies [2d5849a]
  - @rawasi/shared@0.19.0
