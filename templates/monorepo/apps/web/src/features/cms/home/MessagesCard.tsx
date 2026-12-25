import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { ago, initialsOf } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Chip } from '@/components/Chip';
import { Card, CardHeader } from '@/components/Layout';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';

/** The last messages from the site's forms. */
export function MessagesCard() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.cms.messages, { limit: 4 }],
    queryFn: () => api.cms.messages.list({ limit: 4 }),
  });
  return (
    <Card aria-label={t('home.messages')} className="overflow-hidden">
      <CardHeader
        title={t('home.messages')}
        aside={
          <Link to="/cms/messages" className="text-sm font-semibold text-brand no-underline">
            {t('home.all')}
          </Link>
        }
      />
      {q.isPending ? (
        <Skeleton rows={4} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <EmptyState icon="mail">{t('cms.messages.empty')}</EmptyState>
      ) : (
        <ul>
          {q.data.data.map((m) => (
            <li key={m.id} className="border-t border-line-soft">
              <Link
                to={`/cms/messages/${m.id}`}
                className="flex items-center gap-3 px-4 py-3 text-ink no-underline hover:bg-sunken"
              >
                <span
                  aria-hidden="true"
                  className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-soft text-[13px] font-semibold text-brand"
                >
                  {initialsOf(m.name)}
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span>
                    <span className="font-semibold">{m.name}</span>{' '}
                    <span className="text-[13px] text-faint">{ago(m.createdAt)}</span>
                  </span>
                  <span className="truncate text-muted">
                    {m.subject ||
                      m.body ||
                      (m.page && t('cms.messages.fromPage', { page: m.page.title }))}
                  </span>
                </span>
                {!m.readAt && <Chip tone="brand">{t('cms.messages.new')}</Chip>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
