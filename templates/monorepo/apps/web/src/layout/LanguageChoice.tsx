import { useTranslation } from 'react-i18next';
import { LOCALE, type Locale } from '@starter/shared';
import { LANGUAGES, setLanguage } from '@/lib/language';

const LOCALES = Object.keys(LANGUAGES) as Locale[];

/** The app in Arabic or in English, on this browser. */
export function LanguageChoice() {
  const { t } = useTranslation();
  return (
    <div
      role="group"
      aria-label={t('shell.language')}
      className="mt-1 flex gap-1 border-t border-line-soft pt-2"
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l}
          aria-pressed={l === LOCALE}
          onClick={() => setLanguage(l)}
          className="min-h-11 flex-1 rounded-[10px] px-3 hover:bg-sunken aria-pressed:bg-brand-soft aria-pressed:font-semibold aria-pressed:text-brand"
        >
          {LANGUAGES[l]}
        </button>
      ))}
    </div>
  );
}

/** For whoever is not in yet: the way to the other language, by its own name. */
export function OtherLanguage({ className = '' }: { className?: string }) {
  const other = LOCALE === 'ar' ? 'en' : 'ar';
  return (
    <button
      type="button"
      lang={other}
      onClick={() => setLanguage(other)}
      className={`min-h-11 rounded-[10px] px-3 font-semibold hover:underline ${className}`}
    >
      {LANGUAGES[other]}
    </button>
  );
}
