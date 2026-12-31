export type Locale = 'ar' | 'en';

/**
 * The language of the screens: Arabic, unless the page says another before its code runs. The web app's
 * does (`data-language` on `<html>`, `index.html`), by the choice made on the device; the phone app and
 * the public site do not. It stays as it is while a page is open: another one loads the page again.
 */
export const LOCALE: Locale = (() => {
  const { document } = globalThis as {
    document?: { documentElement?: { dataset?: { language?: string } } };
  };
  return document?.documentElement?.dataset?.language === 'en' ? 'en' : 'ar';
})();
