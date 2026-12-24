import { useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router';
import type {
  InAppNotification,
  NotificationPreference,
  SetNotificationPreference,
} from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { FilterTabs } from '@/components/Filters';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';

const FILTERS = ['unread'] as const;

/** My notifications, newest first, 20 a page; opening one marks it read. And what reaches me. */
export function NotificationsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const unread = list.filters.unread?.[0] === 'true';
  const query = { page: list.page, limit: list.limit, ...(unread ? { unread: true } : {}) };
  const q = useQuery({
    queryKey: [...keys.notifications, 'list', query],
    queryFn: () => api.notifications.list(query),
    placeholderData: keepPreviousData,
  });
  const refresh = () => client.invalidateQueries({ queryKey: keys.notifications });
  const readAll = useMutation({
    mutationFn: () => api.notifications.read(),
    onSuccess: () => {
      void refresh();
      toast(t('notifications.readAllDone'));
    },
  });
  const open = async (n: InAppNotification) => {
    if (!n.readAt) await api.notifications.read([n.id]).catch(() => undefined);
    void refresh();
    if (n.link?.startsWith('/')) void navigate(n.link);
  };

  return (
    <>
      <PageHeader
        title={t('notifications.title')}
        subtitle={t('notifications.subtitle')}
        actions={
          <Button
            variant="secondary"
            icon="check"
            busy={readAll.isPending}
            onClick={() => readAll.mutate()}
          >
            {t('notifications.readAll')}
          </Button>
        }
      />
      <FilterTabs<'all' | 'unread'>
        label={t('notifications.title')}
        value={unread ? 'unread' : 'all'}
        options={[
          { value: 'all', label: t('notifications.all') },
          { value: 'unread', label: t('notifications.unread') },
        ]}
        onChange={(v) => list.setFilter('unread', v === 'unread' ? 'true' : undefined)}
      />
      <Card className="overflow-hidden" aria-label={t('notifications.title')}>
        {q.isPending ? (
          <Skeleton rows={5} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          <EmptyState icon="bell">
            {unread ? t('notifications.noUnread') : t('notifications.empty')}
          </EmptyState>
        ) : (
          <>
            <ul className="flex flex-col divide-y divide-line">
              {q.data.data.map((n) => (
                <li key={n.id}>
                  <button
                    type="button"
                    onClick={() => void open(n)}
                    className={`flex w-full flex-col gap-0.5 px-4 py-3 text-start hover:bg-sunken ${n.readAt ? '' : 'bg-brand-wash'}`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      {!n.readAt && (
                        <span
                          aria-hidden="true"
                          className="size-2 shrink-0 rounded-full bg-brand"
                        />
                      )}
                      {n.title}
                      {!n.readAt && <span className="sr-only">({t('notifications.unread')})</span>}
                    </span>
                    <span className="text-[13.5px] text-muted">{n.body}</span>
                    <span className="text-[12.5px] text-faint">{ago(n.createdAt)}</span>
                  </button>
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
      <Preferences />
    </>
  );
}

function Preferences() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const key = [...keys.notifications, 'preferences'];
  const q = useQuery({ queryKey: key, queryFn: api.notifications.preferences });
  const set = useMutation({
    mutationFn: (v: SetNotificationPreference) => api.notifications.setPreference(v),
    onSuccess: (next: NotificationPreference[]) => {
      client.setQueryData(key, next);
      toast(t('notifications.saved'));
    },
  });
  return (
    <Card aria-labelledby="notification-preferences">
      <CardHeader id="notification-preferences" title={t('notifications.preferences')} />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <p className="text-[13.5px] text-muted">{t('notifications.preferencesHint')}</p>
        {q.isPending ? (
          <Skeleton rows={2} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.length === 0 ? (
          <p className="text-faint">{t('notifications.noPreferences')}</p>
        ) : (
          q.data.map((p) => (
            <fieldset key={p.key} className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <legend className="mb-1 font-semibold">{p.labelAr}</legend>
              {p.channels.map((c) => (
                <label key={c.channel} className="flex min-h-11 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={c.enabled}
                    disabled={set.isPending}
                    onChange={(e) =>
                      set.mutate({
                        templateKey: p.key,
                        channel: c.channel,
                        enabled: e.target.checked,
                      })
                    }
                  />
                  {t(`notifications.channels.${c.channel}`)}
                </label>
              ))}
            </fieldset>
          ))
        )}
        <FormError error={set.error} />
      </div>
    </Card>
  );
}
