---
title: AI coding tools
description: The project's rules, the Rawasi packages' guidelines and skills, written for each AI coding tool in its own format.
---

AI coding tools (Claude Code, Cursor, Copilot, Codex and others) write better code when they know
the project's rules. `rawasi ai:install` writes for each tool, in its own format:

- **The project's rules:** the `CLAUDE.md` files at the root and in each app.
- **The Rawasi packages' guidelines:** each installed package ships its own, at exactly the version
  the project has.
- **Ready skills:** tried steps for recurring work.

```bash
pnpm rawasi ai:install           # asks which tools you use
pnpm rawasi ai:install --agents claude,cursor
pnpm ai:update                   # after upgrading the @rawasi packages, or editing a CLAUDE.md
pnpm rawasi ai:update --check    # in CI: fails while it is out of date
```

`create-rawasi` asks about them when it makes the project (or `--ai claude,agents`, or `--ai none`)
and writes them once the packages are installed. It keeps the choice in `package.json`
(`"rawasi".ai`), so `ai:update` writes for the same tools.

## Each tool's files

| Tool                                      | `--agents` | What is written                                                                             |
| ----------------------------------------- | ---------- | ------------------------------------------------------------------------------------------- |
| Claude Code                               | `claude`   | a marked block in `CLAUDE.md` with the packages' guidelines, and skills in `.claude/skills` |
| Codex, Gemini CLI, Jules, Copilot's agent | `agents`   | `AGENTS.md` beside each `CLAUDE.md`, the root one with the guidelines                       |
| Cursor                                    | `cursor`   | `.cursor/rules/rawasi.mdc` always, and a rule for each app over its files                   |
| GitHub Copilot                            | `copilot`  | `.github/copilot-instructions.md`, and each app's in `.github/instructions`                 |

What you write yourself is never touched:

- **In `CLAUDE.md` and `AGENTS.md`:** Rawasi's part is a block between two markers; the rest is
  yours.
- **The other files:** they say they are Rawasi's. Remove that mark and a file is yours:
  `ai:update` leaves it alone and tells you so.

## The skills

Claude Code skills, written for the features your project has:

- `rawasi-module`: a whole new module (`make:module`, then `make:page`, then its rules and tests).
- `rawasi-job`: background work or a schedule.
- `rawasi-feature`: adding one of Rawasi's ready features instead of building it by hand.
- `rawasi-invoicing`: invoices and ZATCA (with invoicing).
- `rawasi-notification`: telling a person something (with notifications).

## The guidelines follow the versions

Every `@rawasi` package ships a short `ai/guidelines.md`: how it is meant to be used, and what to
avoid. After an upgrade, `pnpm ai:update` brings the new version's guidelines, so a tool never
writes code for an API that changed.
