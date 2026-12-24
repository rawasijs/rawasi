import { useTranslation } from 'react-i18next';
import { AsideCard } from '@/components/records/RecordPage';
import { ErrorState, Skeleton } from '@/components/States';
import { SourcesList, SourcesNote } from '../links/Sources';
import { useUses } from './useUses';

/** Where the site shows a file, each with the way to change it there. */
export function UsesCard({ id }: { id: string }) {
  const { t } = useTranslation();
  const q = useUses(id);
  return (
    <AsideCard title={t('cms.media.uses.title')}>
      {q.isPending ? (
        <Skeleton rows={2} />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : q.data.meta.total === 0 ? (
        <p className="text-[13px] text-muted">{t('cms.media.uses.none')}</p>
      ) : (
        <div className="-mx-2">
          <SourcesList sources={q.data.data} total={q.data.meta.total} />
        </div>
      )}
    </AsideCard>
  );
}

/** Why a file is not deleted: what the site still shows it in. */
export function StillShown({ id }: { id: string }) {
  const { t } = useTranslation();
  const uses = useUses(id).data;
  if (!uses || uses.meta.total === 0) return null;
  return (
    <SourcesNote
      title={t('cms.media.uses.stays', { count: uses.meta.total })}
      sources={uses.data}
      total={uses.meta.total}
    />
  );
}
