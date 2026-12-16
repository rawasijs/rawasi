import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';

/** The signed-out pages (sign-in, a reset, an invitation): the brand beside one narrow form. */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-screen flex-wrap">
      <section className="flex flex-[1_1_440px] flex-col justify-between gap-8 bg-brand px-[clamp(24px,5%,64px)] py-10 text-white">
        <div className="flex items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-11 items-center justify-center rounded-xl bg-white/15"
          >
            <Icon name="logo" size={24} />
          </span>
          <span className="font-display text-2xl font-bold">{t('app.name')}</span>
        </div>
        <p className="max-w-[460px] font-display text-4xl leading-[1.35] font-semibold">
          {t('auth.headline')}
        </p>
        <p className="text-[13px] text-brand-soft">
          {t('auth.copyright', { year: new Date().getFullYear() })}
        </p>
      </section>

      <main className="flex flex-[1_1_440px] items-center justify-center px-6 py-10">
        <div className="flex w-full max-w-[400px] flex-col gap-5">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-[26px] leading-[1.35] font-semibold">{title}</h1>
            {subtitle && <p className="text-muted">{subtitle}</p>}
          </div>
          {children}
          {footer}
        </div>
      </main>
    </div>
  );
}
