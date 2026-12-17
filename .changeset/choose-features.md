---
'create-rawasi': minor
---

Choose the features a project starts with: subscriptions (`billing`) and the site's content (`cms`).

- `create-rawasi` asks which features to keep (both by default), or takes `--features all|none|billing,cms`. A feature left out brings nothing: no API module or tables, no screens in the web and phone apps, no words, settings, dependencies or tests, and its routes are cut from `apps/api/openapi.json` and the generated types. The public site needs `cms`: without it, the apps by default (`--yes` with no `--apps`) leave the site out.
- In the starter, every line only one feature needs sits between `rawasi:feature <name>` and `rawasi:end <name>` comments; a project keeping the feature gets the lines without the markers.
- A project's CLAUDE.md lists only the apps it has.
- After installing, the project's own Prettier lays out the code again for its name: a name longer or shorter than the starter's moved some lines past Prettier's width (or back under it), so `pnpm verify` failed its first check. Without an install, the next steps say `pnpm format`.
