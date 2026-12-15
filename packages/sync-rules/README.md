# @rawasi/sync-rules

Keeps project rules in step with a shared kit.

```bash
pnpm add @rawasi/sync-rules
```

Add `.rules-sync.json` to a project:

```json
{
  "kit": "monorepo",
  "values": { "NPM_SCOPE": "acme" },
  "skip": ["docs/rules/00-acme-legal.md"]
}
```

```bash
npx sync-rules --from ../kits --dry-run   # what would change
npx sync-rules --from ../kits             # write it
npx sync-rules --from ../kits --check     # CI: fail when the project drifted
```

A file containing `rules-sync: local` is never overwritten.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
