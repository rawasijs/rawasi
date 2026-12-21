import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { whole } from '@starter/shared';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { useQuickActions } from '@/layout/actions';
import { useAttention } from './useAttention';
import { useFigures } from './useFigures';

/** What waits for the person, each with the place to deal with it. */
export function AttentionCard() {
  const { t } = useTranslation();
  const waiting = useAttention();
  return (
    <Card aria-label={t('home.attention')} className="overflow-hidden">
      <CardHeader title={t('home.attention')} />
      {waiting.length === 0 ? (
        <p className="flex items-center gap-2.5 border-t border-line-soft px-4 py-5 text-muted">
          <Icon name="check" className="text-brand" />
          {t('home.nothingWaits')}
        </p>
      ) : (
        <ul>
          {waiting.map((w) => (
            <li
              key={w.key}
              className="flex items-center gap-3 border-t border-line-soft px-4 py-2.5"
            >
              <Icon name={w.icon} className="shrink-0 text-brand" />
              <span className="min-w-0 flex-1 font-medium">{w.title}</span>
              <Link
                to={w.to}
                aria-label={`${w.action}: ${w.title}`}
                className="inline-flex min-h-11 items-center rounded-[10px] px-2 font-semibold text-brand no-underline hover:bg-brand-wash"
              >
                {w.action}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

/** The app in a few counts, each a link to its list. */
export function FiguresCard() {
  const { t } = useTranslation();
  const figures = useFigures();
  if (figures.length === 0) return null;
  return (
    <Card aria-label={t('home.figuresTitle')} className="overflow-hidden">
      <div className="grid grid-cols-2 gap-px bg-line sm:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]">
        {figures.map((f) => (
          <Link
            key={f.name}
            to={f.to}
            className="flex flex-col bg-surface px-5 py-4 text-ink no-underline hover:bg-sunken"
          >
            <span className="text-sm text-muted">{t(f.name)}</span>
            <span
              className="num font-display text-[28px] leading-snug font-semibold"
              aria-live="polite"
            >
              {f.value === undefined ? '…' : whole(f.value)}
            </span>
          </Link>
        ))}
      </div>
    </Card>
  );
}

/** The things people start most, one press away. */
export function QuickCard() {
  const { t } = useTranslation();
  const actions = useQuickActions();
  if (actions.length === 0) return null;
  return (
    <Card aria-label={t('home.quick')}>
      <CardHeader title={t('home.quick')} />
      <div className="grid grid-cols-2 gap-2.5 px-4 pb-4">
        {actions.map((a) => (
          <Link
            key={a.name}
            to={a.to}
            className="flex min-h-[84px] flex-col items-start justify-between gap-2 rounded-xl bg-sunken p-3.5 font-semibold text-ink no-underline last:odd:col-span-2 hover:bg-brand-soft hover:text-brand"
          >
            <Icon name={a.icon} className="text-brand" />
            {t(a.name)}
          </Link>
        ))}
      </div>
    </Card>
  );
}
