# Contributing to Rawasi

Thank you for helping. Issues and pull requests are welcome in Arabic or English.

## Before you start

- **A bug:** open an issue with the smallest code that shows it, what you expected and what
  happened. A security problem is never an issue: see [SECURITY.md](SECURITY.md).
- **A feature:** open an issue first and say which projects need it. A package holds what three or
  more projects would otherwise write on their own; something only one project needs belongs in
  that project (see "What belongs here" in [CLAUDE.md](CLAUDE.md)).

## Set up

Node 24, pnpm 10, PostgreSQL 16 and Redis 7 (`docker run` them, or use local ones).

```bash
pnpm install
pnpm verify          # build, typecheck, lint, format check and every package's tests
```

The template and generator tests need empty databases and a Redis; without them they are
skipped:

```bash
export PRISMA_TEMPLATE_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/templates_prisma
export TYPEORM_TEMPLATE_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/templates_typeorm
export APP_TEMPLATE_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/app_template
export MAKE_TEST_DATABASE_URL=postgresql://user:pass@127.0.0.1:5432/make_test
export REDIS_URL=redis://127.0.0.1:6379
```

## A change

1. A branch from `main`, one topic per pull request.
2. Tests with the change: every exported function or class has one, and a bug fix starts with a
   failing test. Tests never depend on the clock or the machine's time zone: pass `now` in.
3. A changeset when a published package changes: `pnpm changeset`. Breaking a contract (the error
   body, the list shape, money, permission keys, dates) or removing an export is called out there.
4. `pnpm verify` passes.
5. Commit messages in the conventional style: `feat(make): …`, `fix(nest-auth): …`, `docs: …`.

The rules every package follows (layering, no ORM inside a package, no `any`, strict TypeScript)
are in [CLAUDE.md](CLAUDE.md). When a package changes how a project uses it, the starter in
`templates/monorepo` changes in the same pull request.

By contributing, you agree that your contribution is licensed under the [MIT License](LICENSE).
