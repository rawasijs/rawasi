import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsPage, CmsPost, Revision } from '@starter/api-types';
import { ago } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Card, CardHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { ENTRY_KINDS, type EntryKind } from './kinds';

type Entry = CmsPage | CmsPost;

/** The versions before the current one, newest first, each one restorable. */
export function HistoryCard({
  kind,
  entry,
  onRestore,
}: {
  kind: EntryKind;
  entry: Entry;
  onRestore: (entry: Entry) => void;
}) {
  const k = ENTRY_KINDS[kind];
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const key = [...k.key, entry.id, 'revisions', entry.version];
  const q = useQuery({
    queryKey: key,
    queryFn: () =>
      kind === 'page' ? api.cms.pages.revisions(entry.id) : api.cms.posts.revisions(entry.id),
  });
  const [restoring, setRestoring] = useState<Revision | null>(null);
  const restore = useMutation({
    mutationFn: (r: Revision): Promise<Entry> =>
      kind === 'page'
        ? api.cms.pages.restore(entry.id, r.id, entry.version)
        : api.cms.posts.restore(entry.id, r.id, entry.version),
    onSuccess: (saved, r) => {
      void client.invalidateQueries({ queryKey: k.key });
      onRestore(saved);
      toast(t('cms.editor.history.restored', { version: r.version }));
      setRestoring(null);
    },
  });

  return (
    <Card className="flex flex-col pb-2" aria-labelledby="history-title">
      <CardHeader id="history-title" title={t('cms.editor.history.title')} />
      {q.isPending ? (
        <Skeleton rows={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.data.length === 0 ? (
        <p className="px-4 pb-3 text-[13px] text-faint">{t('cms.editor.history.empty')}</p>
      ) : (
        <ul className="flex flex-col">
          {q.data.data.map((r) => (
            <li
              key={r.id}
              className="flex items-center justify-between gap-2 border-t border-line-soft px-4 py-2.5"
            >
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-[13.5px] font-medium">
                  {t('cms.editor.history.version', { version: r.version })} · {r.title}
                </span>
                <span className="text-[12px] text-faint">
                  {[r.author?.name, ago(r.createdAt)].filter(Boolean).join(' · ')}
                </span>
              </span>
              {can(k.permission('update')) && (
                <Button
                  variant="ghost"
                  className="min-h-9 px-2.5 text-[13px]"
                  onClick={() => {
                    restore.reset();
                    setRestoring(r);
                  }}
                >
                  {t('cms.editor.history.restore')}
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={restoring !== null}
        title={t('cms.editor.history.confirmTitle', { version: restoring?.version ?? 0 })}
        text={t('cms.editor.history.confirmText')}
        confirm={t('cms.editor.history.confirm')}
        busy={restore.isPending}
        error={restore.error}
        onConfirm={() => restoring && restore.mutate(restoring)}
        onClose={() => setRestoring(null)}
      />
    </Card>
  );
}
