import { messageFor } from '@starter/shared';
import i18n from '@/i18n';

export { fieldError } from '@starter/shared';

/** What to tell a person about a failed call, in their language (see `messageFor`). */
export const errorMessage = (error: unknown): string =>
  messageFor(error, i18n.t('errors', { returnObjects: true }));
