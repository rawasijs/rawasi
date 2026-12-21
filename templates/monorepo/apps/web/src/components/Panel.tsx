import { useEffect, useRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { IconButton } from './Button';

/**
 * A side panel beside a list (a form, a record's actions). On a wide screen it stays in view while
 * the list scrolls, and scrolls on its own when taller than the screen; on a phone it falls under
 * the list. Focus moves into it when it opens; Escape closes it.
 */
export function Panel({
  title,
  onClose,
  children,
  className = '',
}: {
  title: ReactNode;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    ref.current
      ?.querySelector<HTMLElement>('input, select, textarea, button:not([data-close])')
      ?.focus();
  }, []);
  return (
    <aside
      ref={ref}
      aria-label={typeof title === 'string' ? title : undefined}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      className={`flex min-w-0 flex-[1_1_320px] flex-col gap-3.5 self-start rounded-[14px] border border-line bg-surface p-[18px] lg:sticky lg:top-[84px] lg:max-h-[calc(100dvh-108px)] lg:overflow-y-auto ${className}`}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-semibold">{title}</h2>
        <IconButton
          icon="close"
          label={t('common.close')}
          onClick={onClose}
          data-close
          className="border-0 bg-ground"
        />
      </div>
      {children}
    </aside>
  );
}
