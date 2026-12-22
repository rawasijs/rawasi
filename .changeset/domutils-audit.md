---
'create-rawasi': patch
---

A new project passes `pnpm audit` again: its `react-native-svg` takes css-select 7, whose `domutils` has the fix for GHSA-42h4-gpjh-8xhf. The pins are for `react-native-svg` and `svgo` alone, so a package of the project's own that wants the older ones (cheerio) keeps them.

A project made before this adds the same line to `pnpm.overrides` in its `package.json`: `"react-native-svg>css-select": "^7.0.0"`.
