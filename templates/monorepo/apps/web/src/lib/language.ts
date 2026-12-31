import { LOCALE, type Locale } from '@starter/shared';
import { writePreference } from './preference';

/** Read by `index.html` as the page opens. */
export const LANGUAGE_KEY = 'app.language';

/** Each language by its own name: whoever reads only that one finds it. */
export const LANGUAGES: Readonly<Record<Locale, string>> = { ar: 'العربية', en: 'English' };

/** This browser's language, from now on: the page is loaded again in it, its direction too. */
export function setLanguage(next: Locale, reload = () => window.location.reload()): void {
  if (next === LOCALE) return;
  writePreference(LANGUAGE_KEY, next);
  reload();
}
