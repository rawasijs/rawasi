---
'@rawasi/make': minor
'create-rawasi': minor
'@rawasi/shared': patch
'@rawasi/server': patch
'@rawasi/nest-common': patch
'@rawasi/nest-auth': patch
'@rawasi/nest-organizations': patch
'@rawasi/nest-jobs': patch
'@rawasi/nest-subscriptions': patch
'@rawasi/notify': patch
'@rawasi/audit': patch
'@rawasi/storage': patch
'@rawasi/http': patch
'@rawasi/react-hooks': patch
'@rawasi/zatca': patch
'@rawasi/payments': patch
'@rawasi/subscriptions': patch
'@rawasi/cms': patch
'@rawasi/ai': patch
'@rawasi/mcp': patch
---

`rawasi ai:install` / `ai:update [--check]`: what AI coding tools read in a project, each in its
own format (Claude Code: a marked block in CLAUDE.md and skills in `.claude/skills` for the
features the project has; AGENTS.md beside each CLAUDE.md; Cursor's `.cursor/rules`; Copilot's
instructions), from the project's CLAUDE.md files and the guidelines of the @rawasi packages
installed, at their versions. What the project wrote itself is never touched. create-rawasi asks
which tools (`--ai`) and writes them once installed; the starter has `pnpm ai:update`.

Each package now ships `ai/guidelines.md`: how it is meant to be used, for an AI coding tool.
