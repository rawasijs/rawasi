import { nest } from '@rawasi/eslint-config/nest';

// The starter's copy inside create-app is checked where it lives, in templates/monorepo.
export default [
  { ignores: ['packages/create-app/template/**', 'docs/**'] },
  ...nest(import.meta.dirname),
];
