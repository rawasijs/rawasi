import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { LOCALE } from '@starter/shared';
import { ar } from '@starter/strings';

void i18n.use(initReactI18next).init({
  lng: LOCALE,
  fallbackLng: LOCALE,
  resources: { ar: { translation: ar } },
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;
