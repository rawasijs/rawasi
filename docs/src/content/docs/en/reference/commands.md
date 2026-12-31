---
title: Every command in one place
description: Every command a Rawasi project needs, and when to run it.
---

Every command runs at the project's root.

## Getting started

| Command                    | What it does                                                             |
| -------------------------- | ------------------------------------------------------------------------ |
| `npm create rawasi@latest` | A new project: it asks the apps, the features and the database           |
| `pnpm install`             | Installs the packages                                                    |
| `pnpm db:setup`            | Once: the database, its tables and the first administrator; safe again   |
| `pnpm dev`                 | The API, the web app and the site together (and the database if needed)  |
| `pnpm dev:mobile`          | The phone app (Expo), in a second terminal                               |
| `pnpm rawasi doctor`       | When something does not start: checks everything, and says how to fix it |

## The database

| Command                     | What it does                                                                    |
| --------------------------- | ------------------------------------------------------------------------------- |
| `pnpm db:start` / `db:stop` | The project's database: inside it (`.data/postgres`) or Docker's containers     |
| `pnpm db:migrate`           | After changing `prisma/schema.prisma`: a new migration, applied                 |
| `pnpm db:seed`              | The roles, the first administrator, the countries and cities (safe again)       |
| `pnpm db:demo`              | [Made-up data in Arabic](../../guides/seed/) for development (safe again)       |
| `pnpm rawasi db use mysql`  | Moves the project to MySQL or MariaDB ([not its data](../../guides/databases/)) |

## Building features

| Command                                               | What it does                                                                   |
| ----------------------------------------------------- | ------------------------------------------------------------------------------ |
| `pnpm rawasi`                                         | A menu that asks: a module, its screens, a background job, or removing         |
| `pnpm rawasi make:module invoices --fields "…"`       | A whole module in the API (the menu's work, as options)                        |
| `pnpm api:types`                                      | After changing a route or a DTO: `openapi.json` and the apps' types            |
| `pnpm rawasi make:page invoices`                      | The module's screens: its list, and a page for each record                     |
| `pnpm rawasi make:job send-receipt --module invoices` | A background job, or a scheduled one with `--cron`                             |
| `pnpm rawasi make:factory lease_items`                | Made-up records for [a table you wrote yourself](../../guides/seed/)           |
| `pnpm rawasi remove:module invoices`                  | Takes a module out, with a migration dropping its table                        |
| `pnpm rawasi add cms`                                 | A feature the project was made without (accounts, organizations, cms, places…) |

## Checking

| Command                        | What it does                                          |
| ------------------------------ | ----------------------------------------------------- |
| `pnpm verify`                  | Everything: formatting, types, lint, tests and builds |
| `pnpm --filter ./apps/web e2e` | The web app's browser tests (with the API running)    |

## Deploying

| Command                    | What it does                                                                        |
| -------------------------- | ----------------------------------------------------------------------------------- |
| `pnpm prod:init`           | On the server: asks the domains and emails, writes `deploy/.env` with fresh secrets |
| `pnpm prod:up`             | Builds and starts it all over HTTPS; again to deploy a new version                  |
| `pnpm prod:logs`           | What it is doing on the server                                                      |
| `pnpm prod:backup`         | A backup now (one is taken every night)                                             |
| `pnpm prod:backups`        | The backups there are, on the server and off it                                     |
| `pnpm prod:restore <name>` | The database and the files back to one of them, after backing up what is there      |

The details are in [Deployment](../../guides/deployment/).
