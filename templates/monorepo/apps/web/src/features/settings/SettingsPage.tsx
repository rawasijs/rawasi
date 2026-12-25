import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { IconTile } from '@/components/Icon';
import { PageHeader } from '@/components/Layout';
import { useSettings } from '@/layout/settings';

/** Everything that is set once, in one place: each said in a line, and its page a press away. */
export function SettingsPage() {
  const { t } = useTranslation();
  const groups = useSettings();
  return (
    <>
      <PageHeader title={t('settings.title')} subtitle={t('settings.subtitle')} />
      {groups.map((g) => (
        <section key={g.key} aria-labelledby={`settings-${g.key}`} className="flex flex-col gap-3">
          <h2 id={`settings-${g.key}`} className="font-display text-[17px] font-semibold">
            {t(`settings.groups.${g.key}`)}
          </h2>
          <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.items.map((item) => (
              <li key={item.to}>
                <Link
                  to={item.to}
                  className="flex h-full items-start gap-3.5 rounded-2xl border border-line bg-surface p-4 text-ink no-underline transition-colors hover:border-brand-muted hover:bg-brand-wash"
                >
                  <IconTile name={item.icon} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="font-semibold">{t(`settings.items.${item.key}.name`)}</span>
                    <span className="text-[13.5px] leading-relaxed text-muted">
                      {t(`settings.items.${item.key}.about`)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
