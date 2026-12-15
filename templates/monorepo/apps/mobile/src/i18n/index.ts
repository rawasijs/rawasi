// Hermes has no complete Intl.PluralRules, so i18next would read every Arabic count as "other"
// (3 شخص instead of 3 أشخاص). The polyfill, with Arabic's rules, comes first.
import '@formatjs/intl-pluralrules/polyfill-force.js';
import '@formatjs/intl-pluralrules/locale-data/ar.js';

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
