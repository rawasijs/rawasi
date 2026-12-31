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
- `rawasi-site`: a new section in the page builder, or a page or a form of the public site (with the site).
- `rawasi-marketing`: a booking or a payment of your own in the marketing report, and told to the platforms (with marketing).
- `rawasi-follow-up`: a record of your own given to someone, who goes back to it on its day (with follow-ups).
- `rawasi-approval`: a record of your own that goes on only once the right people agree (with approvals).
- `rawasi-payment-link`: a record of your own that a customer pays for from a link (with payment links).

## The project's MCP server

`pnpm rawasi mcp` is an MCP server on stdio that the AI tool asks about your project while it
works on it. All its tools only read:

- `project_info`: the features, the apps, the Rawasi packages' versions, and the settings' names
  with whether each is set. Never their values.
- `list_routes` and `route_details`: the API's routes from `apps/api/openapi.json`, with their
  permissions, inputs and answers.
- `database_schema`: the models, tables and fields from `schema.prisma`.
- `database_query`: one SQL statement on the development database (`DATABASE_URL` in
  `apps/api/.env`), in a read-only transaction. The database itself refuses any write, with a limit
  of five seconds and 100 rows. Where that login is a superuser (as on a development machine), the
  query runs as `rawasi_reader`, a login the tool makes in the database that reads the tables and can
  neither run a program nor reach the server's files.
- `permissions` and `error_codes`: the permission keys the routes need, and the error codes with
  what each means.
- `package_docs`: the installed Rawasi packages' docs and guidelines at their versions, with a
  search.

`ai:install` registers it with each tool that reads MCP settings from the project:

| Tool               | File               |
| ------------------ | ------------------ |
| Claude Code        | `.mcp.json`        |
| Cursor             | `.cursor/mcp.json` |
| Copilot in VS Code | `.vscode/mcp.json` |

The other servers already in those files stay as they are. Codex and Gemini CLI take their MCP
servers from the user's settings: add the command `pnpm exec rawasi mcp` there yourself.

## The guidelines follow the versions

Every `@rawasi` package ships a short `ai/guidelines.md`: how it is meant to be used, and what to
avoid. After an upgrade, `pnpm ai:update` brings the new version's guidelines, so a tool never
writes code for an API that changed.
