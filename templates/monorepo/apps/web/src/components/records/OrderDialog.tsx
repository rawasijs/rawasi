import { useState } from 'react';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { SortableList } from '@/components/Sortable';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { movedRows } from './movedRows';
import type { ListQuery, Source } from './types';

/** The most one dialog puts in order: the API's largest page. */
const MOST = 100;

/** A list put in order by dragging, as the site shows it. */
export function OrderDialog<T extends { id: string }>({
  title,
  source,
  queryKey,
  query,
  nameOf,
  positionOf,
  save,
  onClose,
}: {
  title: string;
  source: Source<T>;
  queryKey: QueryKey;
  /** The list's filters: only what it shows is put in order. */
  query: ListQuery;
  nameOf: (row: T) => string;
  positionOf: (row: T) => number;
  save: (id: string, position: number) => Promise<unknown>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const asked = { ...query, page: 1, limit: MOST };
  const q = useQuery({
    queryKey: [...queryKey, 'order', asked],
    queryFn: () => source.list(asked),
    // As it is now, not as it was when it was last put in order.
    gcTime: 0,
  });
  const [sorted, setSorted] = useState<T[] | null>(null);
  const rows = sorted ?? q.data?.data ?? [];
  const done = useMutation({
    mutationFn: async () => {
      for (const { id, position } of movedRows(rows, positionOf)) await save(id, position);
    },
    onSuccess: () => {
      toast(t('records.order.saved'));
      onClose();
    },
    // Some may be saved when one is refused: the list shows how it ended.
    onSettled: () => client.invalidateQueries({ queryKey }),
  });
  return (
    <Dialog open title={title} onClose={onClose}>
      <p className="text-muted">{t('records.order.hint')}</p>
      <div className="-mx-2 max-h-[56dvh] overflow-y-auto">
        {q.isPending ? (
          <Skeleton rows={5} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : rows.length < 2 ? (
          <EmptyState>{t('records.order.few')}</EmptyState>
        ) : (
          <SortableList items={rows} nameOf={nameOf} onReorder={setSorted}>
            {(r) => <span className="block truncate py-2 pe-2 font-medium">{nameOf(r)}</span>}
          </SortableList>
        )}
      </div>
      {(q.data?.meta.total ?? 0) > MOST && (
        <p className="text-[13px] text-amber">{t('records.order.most', { count: MOST })}</p>
      )}
      <FormError error={done.error} />
      <div className="flex justify-end gap-2.5">
        <Button variant="secondary" onClick={onClose}>
          {t('common.cancel')}
        </Button>
        <Button disabled={!sorted} busy={done.isPending} onClick={() => done.mutate()}>
          {t('records.order.save')}
        </Button>
      </div>
    </Dialog>
  );
}
