import { useEffect, useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { CmsMessage } from '@starter/api-types';
import { ago, instantDate, mobile } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { Panel } from '@/components/Panel';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';

const STATUSES = ['all', 'new', 'read'] as const;
type Status = (typeof STATUSES)[number];
const FILTERS = ['status'] as const;

/** What visitors sent from the site's contact form: new first, opened to read and answer. */
export function CmsMessagesPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const status: Status = STATUSES.find((s) => s === list.filters.status?.[0]) ?? 'all';
  const query = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    ...(status === 'all' ? {} : { status }),
  };
  const q = useQuery({
    queryKey: [...keys.cms.messages, query],
    queryFn: () => api.cms.messages.list(query),
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<CmsMessage | null>(null);

  return (
    <>
      <PageHeader title={t('cms.messages.title')} subtitle={t('cms.messages.subtitle')} />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('cms.messages.searchPlaceholder')}
        />
        <FilterTabs
          label={t('cms.stateFilter')}
          value={status}
          options={STATUSES.map((s) => ({ value: s, label: t(`cms.messages.statuses.${s}`) }))}
          onChange={(s) => list.setFilter('status', s === 'all' ? undefined : s)}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Card
          className="min-w-0 flex-[999_1_560px] overflow-hidden"
          aria-label={t('cms.messages.title')}
        >
          {q.isPending ? (
            <Skeleton rows={5} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>
              {list.activeFilterCount ? t('cms.messages.noMatch') : t('cms.messages.empty')}
            </EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[600px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '32%' }}>
                        {t('cms.messages.from')}
                      </th>
                      <th scope="col" style={{ width: '46%' }}>
                        {t('cms.messages.subject')}
                      </th>
                      <th scope="col" style={{ width: '22%' }}>
                        {t('cms.messages.received')}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((m) => (
                      <tr key={m.id} className={open?.id === m.id ? 'bg-brand-wash' : undefined}>
                        <th scope="row">
                          <button
                            type="button"
                            onClick={() => setOpen(m)}
                            aria-label={t('cms.messages.open', { name: m.name })}
                            className="flex flex-col items-start text-start"
                          >
                            <span
                              className={`flex items-center gap-2 ${m.readAt ? 'font-medium' : 'font-bold'}`}
                            >
                              {m.name}
                              {!m.readAt && <Chip tone="brand">{t('cms.messages.new')}</Chip>}
                            </span>
                            <span className="text-[12.5px] font-normal text-faint">
                              <bdi dir="ltr">{m.email ?? mobile(m.mobile)}</bdi>
                            </span>
                          </button>
                        </th>
                        <td className="text-muted">
                          <span className="line-clamp-2">{m.subject ?? m.body}</span>
                        </td>
                        <td className="text-muted">{ago(m.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </TableBox>
              <Pagination
                page={list.page}
                limit={list.limit}
                total={q.data.meta.total}
                onPage={list.setPage}
              />
            </>
          )}
        </Card>
        {open && <MessagePanel key={open.id} message={open} onClose={() => setOpen(null)} />}
      </div>
    </>
  );
}

function MessagePanel({ message, onClose }: { message: CmsMessage; onClose: () => void }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [current, setCurrent] = useState(message);
  const [removing, setRemoving] = useState(false);
  const mark = useMutation({
    mutationFn: (read: boolean) => api.cms.messages.update(message.id, { read }),
    onSuccess: (saved) => {
      setCurrent(saved);
      void client.invalidateQueries({ queryKey: keys.cms.messages });
    },
  });
  const remove = useMutation({
    mutationFn: () => api.cms.messages.remove(message.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.messages });
      toast(t('cms.messages.remove.done'));
      onClose();
    },
  });
  const canUpdate = can('cms-messages:update');
  // Opening a new message reads it.
  useEffect(() => {
    if (canUpdate && !message.readAt) mark.mutate(true);
    // Once, for the message opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [message.id]);
  const digits = current.mobile?.replace(/\D/g, '');

  return (
    <Panel title={current.subject ?? t('cms.messages.noSubject')} onClose={onClose}>
      <div className="flex flex-col gap-1">
        <span className="font-semibold">{current.name}</span>
        {current.email && (
          <a href={`mailto:${current.email}`} className="text-brand">
            <bdi dir="ltr">{current.email}</bdi>
          </a>
        )}
        {current.mobile && (
          <a href={`tel:${current.mobile}`} className="text-brand">
            <bdi dir="ltr">{mobile(current.mobile)}</bdi>
          </a>
        )}
        <span className="text-[12.5px] text-faint">{instantDate(current.createdAt)}</span>
      </div>
      <p className="whitespace-pre-wrap rounded-[10px] bg-sunken p-3 text-[14.5px] leading-relaxed">
        {current.body}
      </p>
      <FormError error={mark.error ?? remove.error} />
      <span className="flex flex-wrap gap-2">
        {current.email && (
          <a
            href={`mailto:${current.email}?subject=${encodeURIComponent(current.subject ?? '')}`}
            className="inline-flex min-h-11 items-center rounded-[10px] bg-brand px-4 font-semibold text-on-brand no-underline hover:bg-brand-hover"
          >
            {t('cms.messages.reply')}
          </a>
        )}
        {digits && (
          <a
            href={`https://wa.me/${digits}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center rounded-[10px] border border-line-strong px-4 font-semibold text-ink no-underline hover:bg-sunken"
          >
            {t('cms.messages.whatsapp')}
          </a>
        )}
        {canUpdate && (
          <Button
            variant="ghost"
            busy={mark.isPending}
            onClick={() => mark.mutate(!current.readAt)}
          >
            {current.readAt ? t('cms.messages.markNew') : t('cms.messages.markRead')}
          </Button>
        )}
        {can('cms-messages:delete') && (
          <Button variant="ghost" icon="trash" onClick={() => setRemoving(true)}>
            {t('common.delete')}
          </Button>
        )}
      </span>
      <ConfirmDialog
        open={removing}
        title={t('cms.messages.remove.title', { name: current.name })}
        text={t('cms.messages.remove.text')}
        confirm={t('cms.messages.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onClose={() => setRemoving(false)}
      />
    </Panel>
  );
}
