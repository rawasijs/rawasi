import { hrefOfPath } from '@rawasi/cms';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { LinkTarget } from '@starter/api-types';
import { api } from '@/api/client';
import { Card, CardHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { ErrorState } from '@/components/States';
import { LinksOf } from '../links/LinksOf';
import { LinkSummary } from '../links/LinkSummary';
import { brokenKey } from '../links/queries';
import { SourcesList } from '../links/Sources';

const PAGE_SIZE = 10;

/** Where the thing itself is put right, when it is there: published, opened, given its number. */
function placeOf({ kind, id, state }: LinkTarget): string | null {
  if (kind === 'page' && id) return `/cms/pages/${id}?tab=publish`;
  if (kind === 'post' && id && state !== 'closed') return `/cms/posts/${id}`;
  if (state === 'closed') return '/cms/options';
  return kind === 'contact' ? '/cms/settings' : null;
}

/** The site's links that open nothing for visitors: what each leads to, and every place it is in. */
export function BrokenLinks() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const q = useQuery({
    queryKey: [...brokenKey, page],
    queryFn: () => api.cms.links.broken({ page, limit: PAGE_SIZE }),
    placeholderData: keepPreviousData,
  });
  if (q.isPending) return null;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  const { data, meta } = q.data;
  if (meta.total === 0) return null;
  return (
    <Card aria-labelledby="broken-links">
      <CardHeader
        id="broken-links"
        title={t('cms.links.broken.title')}
        aside={
          <span className="text-[13px] text-danger">
            {t('cms.links.broken.count', { count: meta.total })}
          </span>
        }
      />
      <p className="-mt-2 px-4 pb-3 text-[13.5px] text-muted">{t('cms.links.broken.hint')}</p>
      <LinksOf locale="ar" targets={data.map((b) => b.target)}>
        <ul>
          {data.map(({ target, sources, sourcesCount }) => {
            const place = placeOf(target);
            return (
              <li
                key={target.path}
                className="grid gap-x-6 gap-y-2 border-t border-line-soft px-4 py-3.5 lg:grid-cols-2"
              >
                <div className="flex min-w-0 flex-col items-start gap-2">
                  <LinkSummary href={hrefOfPath(target.path)} />
                  {place && (
                    <Link to={place} className="ms-7 text-[13.5px] font-semibold text-brand">
                      {t(
                        target.state === 'closed'
                          ? 'cms.links.broken.open'
                          : target.kind === 'contact'
                            ? 'cms.links.toSettings'
                            : 'cms.links.broken.publish',
                      )}
                    </Link>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="px-2 text-[12.5px] text-faint">{t('cms.links.broken.in')}</h3>
                  <SourcesList sources={sources} total={sourcesCount} />
                </div>
              </li>
            );
          })}
        </ul>
      </LinksOf>
      <Pagination page={page} limit={PAGE_SIZE} total={meta.total} onPage={setPage} />
    </Card>
  );
}
