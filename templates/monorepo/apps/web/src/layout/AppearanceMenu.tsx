import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';
import { LanguageChoice } from './LanguageChoice';
import { setTheme, THEMES, useTheme } from '@/lib/theme';

/** Light, dark, or as the device is set: this browser's choice. */
export function AppearanceMenu() {
  const { t } = useTranslation();
  const theme = useTheme();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => {
      if (!box.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', away);
    return () => document.removeEventListener('pointerdown', away);
  }, [open]);
  return (
    <div
      ref={box}
      className="relative"
      onKeyDown={(e) => {
        if (e.key !== 'Escape' || !open) return;
        setOpen(false);
        box.current?.querySelector('button')?.focus();
      }}
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-label={t('shell.look')}
        title={t('shell.look')}
        className="flex size-11 items-center justify-center rounded-[10px] text-muted hover:bg-sunken"
      >
        <Icon name="palette" />
      </button>
      {open && (
        <fieldset className="absolute end-0 top-12 z-40 w-56 rounded-[14px] border border-line bg-surface p-2 shadow-xl">
          <legend className="sr-only">{t('shell.look')}</legend>
          {THEMES.map((name) => (
            <label
              key={name}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-[10px] px-3 hover:bg-sunken has-checked:bg-brand-soft has-checked:font-semibold has-checked:text-brand"
            >
              <input
                type="radio"
                name="theme"
                value={name}
                checked={theme === name}
                onChange={() => setTheme(name)}
                className="size-4 accent-brand"
              />
              {t(`shell.themes.${name}`)}
            </label>
          ))}
          <LanguageChoice />
        </fieldset>
      )}
    </div>
  );
}
