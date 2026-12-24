import { hrefOfPath } from '@rawasi/cms';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Card, CardHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';
import { LinkSummary } from '../links/LinkSummary';
import { SourcesList } from '../links/Sources';
import { useSources } from '../links/useSources';
import { pathOf, type EntryKind } from './kinds';
import type { Entry } from './useEntry';

/**
 * How an entry is tied to the rest of the site, as it was last saved: what leads visitors to it,
 * and the links in it that open nothing for them.
 */
export function LinksCard({ kind, entry }: { kind: EntryKind; entry: Entry }) {
  const { t } = useTranslation();
  const q = useSources(pathOf(kind, entry));
  const closed = entry.links.filter((l) => l.state !== 'open');
  return (
    <Card className="flex flex-col gap-3 pb-3" aria-labelledby="links-title">
      <CardHeader id="links-title" title={t('cms.links.card')} />
      {closed.length > 0 && (
        <section className="flex flex-col gap-2 px-4">
          <h3 className="text-[13px] font-medium text-danger">{t('cms.links.inside')}</h3>
          <ul className="flex flex-col gap-2">
            {closed.map((l) => (
              <li key={l.path} className="flex">
                <LinkSummary href={hrefOfPath(l.path)} />
              </li>
            ))}
          </ul>
        </section>
      )}
      <section className="flex flex-col gap-1">
        <h3 className="px-4 text-[13px] font-medium text-ink-2">{t('cms.links.toHere')}</h3>
        {q.isPending ? (
          <Skeleton rows={2} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.meta.total === 0 ? (
          <p className="px-4 pb-1 text-[13px] text-muted">
            {t(`cms.links.nothing.${kind}`)}{' '}
            {kind === 'page' && (
              <Link to="/cms/menus" className="font-semibold whitespace-nowrap text-brand">
                {t('cms.links.toMenus')}
              </Link>
            )}
          </p>
        ) : (
          <div className="px-2">
            <SourcesList sources={q.data.data} total={q.data.meta.total} />
          </div>
        )}
      </section>
    </Card>
  );
}
