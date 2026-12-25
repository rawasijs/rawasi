import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { MarketingConnection } from '@starter/api-types';
import { whole } from '@starter/shared';
import { api } from '@/api/client';
import { ButtonLink } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { IconTile } from '@/components/Icon';
import { PageHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';
import { useBackToSettings } from '@/layout/settings';
import { CONNECTIONS, CONNECTIONS_KEY, DELIVERIES, providerIcon, statusOf } from './connection';

/** The ad platforms the API itself tells of each request and payment: how each stands. */
export function ConnectionsPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: CONNECTIONS_KEY, queryFn: api.marketing.connections.list });
  return (
    <>
      <PageHeader
        back={useBackToSettings()}
        title={t('marketing.connections.title')}
        subtitle={t('marketing.connections.subtitle')}
        actions={
          <ButtonLink to={DELIVERIES} variant="secondary" icon="history">
            {t('marketing.deliveries.title')}
          </ButtonLink>
        }
      />
      {q.isPending ? (
        <Skeleton rows={5} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {q.data.map((c) => (
            <li key={c.provider}>
              <ConnectionLink connection={c} />
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function ConnectionLink({ connection: c }: { connection: MarketingConnection }) {
  const { t } = useTranslation();
  const status = statusOf(c);
  return (
    <Link
      to={`${CONNECTIONS}/${c.provider}`}
      className="flex h-full items-start gap-3.5 rounded-2xl border border-line bg-surface p-4 text-ink no-underline transition-colors hover:border-brand-muted hover:bg-brand-wash"
    >
      <IconTile name={providerIcon(c.provider)} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
          <span className="font-semibold">
            <bdi>{t(`marketing.connections.providers.${c.provider}.name`)}</bdi>
          </span>
          <Chip tone={status.tone}>{t(`marketing.connections.status.${status.key}`)}</Chip>
        </span>
        <span className="text-[13.5px] leading-relaxed text-muted">
          {t(`marketing.connections.providers.${c.provider}.about`)}
        </span>
        {(c.sent > 0 || c.failed > 0) && (
          <span className="mt-1 flex flex-wrap gap-x-3 text-[13px] text-ink-2">
            <span className="text-faint">{t('marketing.connections.week.title')}</span>
            <span>{`${t('marketing.connections.week.sent')} ${whole(c.sent)}`}</span>
            {c.failed > 0 && (
              <span className="font-medium text-danger">
                {`${t('marketing.connections.week.failed')} ${whole(c.failed)}`}
              </span>
            )}
          </span>
        )}
      </span>
    </Link>
  );
}
