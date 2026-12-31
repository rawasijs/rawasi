import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { TrashItem } from '@starter/api-types';
import type { TrashApi } from '@starter/api-client';
import { ago, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { RecordsPage } from '@/components/records/RecordsPage';
import { useToast } from '@/components/useToast';
import { errorMessage } from '@/lib/errors';
import { useBackToSettings } from '@/layout/settings';

// rawasi:feature organizations
/** What was deleted in the organization. */
export function TrashPage() {
  const { t } = useTranslation();
  return <Trash of={api.trash} queryKey={keys.trash} resource="trash" title={t('trash.title')} />;
}

// rawasi:end organizations
/** What was deleted of the app's own: its site, its data. */
export function PlatformTrashPage() {
  const { t } = useTranslation();
  return (
    <Trash
      of={api.platform.trash}
      queryKey={keys.platformTrash}
      resource="platform-trash"
      title={t('trash.platformTitle')}
    />
  );
}

/** What was deleted in the last 30 days, the latest first: brought back in one press. */
function Trash({
  of,
  queryKey,
  resource,
  title,
}: {
  of: TrashApi;
  queryKey: QueryKey;
  resource: string;
  title: string;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const back = useBackToSettings();
  const toast = useToast();
  const client = useQueryClient();
  const [purging, setPurging] = useState<TrashItem | null>(null);
  const types = useQuery({ queryKey: [...queryKey, 'types'], queryFn: () => of.types() });
  const restore = useMutation({
    mutationFn: (item: TrashItem) => of.restore(item.id),
    onSuccess: () => {
      toast(t('trash.restored'));
      // It is in its own list again, and in whatever counts it or points at it.
      return client.invalidateQueries();
    },
    // What stands in its way, in words: its name is taken, or what it belongs to is gone.
    onError: (e) => toast(errorMessage(e)),
  });
  const purge = useMutation({
    mutationFn: (item: TrashItem) => of.purge(item.id),
    onSuccess: () => {
      toast(t('trash.purged'));
      setPurging(null);
      return client.invalidateQueries({ queryKey });
    },
  });
  const mayChange = can(`${resource}:update`);

  return (
    <RecordsPage
      resource={resource}
      queryKey={queryKey}
      source={{ list: (query) => of.list(query) }}
      back={back}
      title={title}
      subtitle={t('trash.subtitle')}
      empty={t('trash.empty')}
      icon="trash"
      searchPlaceholder={t('trash.searchPlaceholder')}
      filters={[
        {
          kind: 'select',
          key: 'type',
          label: t('trash.type'),
          all: t('trash.allTypes'),
          options: (types.data ?? []).map((k) => ({
            value: k.type,
            label: `${k.label} (${k.count})`,
          })),
        },
      ]}
      lead={{ label: t('trash.what'), title: (i) => i.title, note: (i) => i.typeLabel }}
      columns={[
        {
          key: 'deletedAt',
          label: t('trash.deletedAt'),
          className: 'whitespace-nowrap text-muted',
          cell: (i) => ago(i.deletedAt),
        },
        {
          key: 'deletedBy',
          label: t('trash.deletedBy'),
          className: 'text-muted',
          cell: (i) => i.deletedBy?.name ?? '—',
        },
        {
          key: 'left',
          label: t('trash.left'),
          className: 'whitespace-nowrap text-muted',
          cell: (i) => instantDate(i.expiresAt, false),
        },
      ]}
      extra={(i) =>
        mayChange &&
        i.editable && (
          <>
            <Button
              variant="secondary"
              icon="undo"
              aria-label={t('trash.restoreOf', { name: i.title })}
              disabled={restore.isPending}
              onClick={() => restore.mutate(i)}
            >
              {t('trash.restore')}
            </Button>
            <IconButton
              icon="trash"
              tone="danger"
              className="border-0 bg-transparent"
              label={t('trash.purge', { name: i.title })}
              onClick={() => {
                purge.reset();
                setPurging(i);
              }}
            />
          </>
        )
      }
    >
      {purging && (
        <ConfirmDialog
          open
          title={t('trash.purgeTitle', { name: purging.title })}
          text={t('trash.purgeText')}
          confirm={t('trash.purgeConfirm')}
          busy={purge.isPending}
          error={purge.error}
          onConfirm={() => purge.mutate(purging)}
          onClose={() => setPurging(null)}
        />
      )}
    </RecordsPage>
  );
}
