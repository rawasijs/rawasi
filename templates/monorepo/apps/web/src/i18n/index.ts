import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LOCALE } from '@starter/shared';
import { ar } from '@starter/strings';

void i18n.use(initReactI18next).init({
  lng: LOCALE,
  fallbackLng: 'ar',
  resources: { ar: { translation: ar } },
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** The words of the language chosen, before the first screen: English is fetched by whoever reads it. */
export async function loadWords(locale = LOCALE): Promise<void> {
  if (locale !== 'en') return;
  const { en } = await import('@starter/strings/en');
  i18n.addResourceBundle('en', 'translation', en);
}

export default i18n;
