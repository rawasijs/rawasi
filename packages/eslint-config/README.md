# @rawasi/eslint-config

ESLint flat presets: `base`, `nest` and `react`, type-aware, with a boundary rule that stops one
app from importing another.

```bash
pnpm add -D @rawasi/eslint-config eslint
```

```js
// eslint.config.mjs
import { nest } from '@rawasi/eslint-config/nest';

export default nest(import.meta.dirname, { appPackages: ['@acme/web', '@acme/mobile'] });
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
