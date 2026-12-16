import { useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { DeviceSession } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';

/** My signed-in devices, last used first; any one but this can be signed out at once. */
export function SessionsCard() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
  });
  const query = { page: list.page, limit: list.limit };
  const q = useQuery({
    queryKey: [...keys.sessions, query],
    queryFn: () => api.auth.sessions.list(query),
    placeholderData: keepPreviousData,
  });
  const done = (message: string) => {
    void client.invalidateQueries({ queryKey: keys.sessions });
    toast(message);
  };
  const end = useMutation({
    mutationFn: (s: DeviceSession) => api.auth.sessions.end(s.id),
    onSuccess: () => done(t('account.sessions.ended')),
  });
  const endOthers = useMutation({
    mutationFn: () => api.auth.sessions.endOthers(),
    onSuccess: () => done(t('account.sessions.endedOthers')),
  });
  const name = (s: DeviceSession) => s.device ?? t('account.sessions.unknown');

  return (
    <Card className="min-w-0 flex-[999_1_480px] overflow-hidden" aria-labelledby="sessions-title">
      <CardHeader
        id="sessions-title"
        title={t('account.sessions.title')}
        aside={
          (q.data?.meta.total ?? 0) > 1 && (
            <Button
              variant="secondary"
              busy={endOthers.isPending}
              onClick={() => endOthers.mutate()}
            >
              {t('account.sessions.endOthers')}
            </Button>
          )
        }
      />
      <p className="px-4 pb-3 text-sm text-muted">{t('account.sessions.subtitle')}</p>
      <div className="px-4">
        <FormError error={end.error ?? endOthers.error} />
      </div>
      {q.isPending ? (
        <Skeleton rows={3} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <ul className="flex flex-col">
            {q.data.data.map((s) => (
              <li
                key={s.id}
                className="flex flex-wrap items-center gap-3 border-t border-line-soft px-4 py-3"
              >
                <span
                  aria-hidden="true"
                  className="flex size-10 shrink-0 items-center justify-center rounded-[10px] bg-sunken text-muted"
                >
                  <Icon name="device" />
                </span>
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="flex flex-wrap items-center gap-2 font-semibold">
                    <bdi>{name(s)}</bdi>
                    {s.current && <Chip tone="brand">{t('account.sessions.current')}</Chip>}
                  </span>
                  <span className="text-[12.5px] text-faint">
                    {t('account.sessions.lastUsed', { when: ago(s.lastUsedAt) })} ·{' '}
                    {t('account.sessions.signedIn', { date: instantDate(s.createdAt) })}
                  </span>
                </span>
                {!s.current && (
                  <Button
                    variant="secondary"
                    aria-label={t('account.sessions.endLabel', { device: name(s) })}
                    busy={end.isPending && end.variables?.id === s.id}
                    onClick={() => end.mutate(s)}
                  >
                    {t('account.sessions.end')}
                  </Button>
                )}
              </li>
            ))}
          </ul>
          <Pagination
            page={list.page}
            limit={list.limit}
            total={q.data.meta.total}
            onPage={list.setPage}
          />
        </>
      )}
    </Card>
  );
}
