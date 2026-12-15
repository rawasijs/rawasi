# @rawasi/settings

Typed settings, per-tenant overrides, secrets, feature flags.

```bash
pnpm add @rawasi/settings
```

```ts
const lowStock = defineSetting({
  key: 'inventory.lowStockLevel',
  default: 5,
  scope: 'scoped',
  parse: parsers.int({ min: 0 }),
});
const reports = defineFlag('reports');
const settings = new Settings({
  definitions: [lowStock, reports],
  store,
  sealer: secretBox,
  cache,
});
await settings.get(lowStock, merchantId); // merchant → platform → default
await settings.isEnabled(reports, merchantId);
await settings.publicValues(merchantId); // for the frontend bootstrap
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
