import { nest } from '@rawasi/eslint-config/nest';

// Apps never import each other: what the web or the phone shares with the API is a package.
export default nest(import.meta.dirname, { appPackages: ['@starter/web', '@starter/mobile'] });
