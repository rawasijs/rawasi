import { base } from '@rawasi/eslint-config/base';

// A package never reaches into an app.
export default base(import.meta.dirname, {
  appPackages: ['@starter/api', '@starter/web', '@starter/mobile'],
});
