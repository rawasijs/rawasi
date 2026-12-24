import { useRef, useState, type DragEvent } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { fileSize } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { useFromList } from '@/components/records/address';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { Thumb } from './Thumb';
import { ACCEPT, uploadFile } from './upload';

const KINDS = ['all', 'image', 'film', 'document'] as const;
type Kind = (typeof KINDS)[number];
const FILTERS = ['kind'] as const;
const LIMIT = 24;

/**
 * The site's images, films and PDFs: upload (a button or a drop) and search; each opened on a page
 * of its own (`CmsFilePage`).
 */
export function CmsMediaPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const fromList = useFromList();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const kind: Kind = KINDS.find((k) => k === list.filters.kind?.[0]) ?? 'all';
  const query = {
    page: list.page,
    limit: LIMIT,
    search: list.search || undefined,
    ...(kind === 'all' ? {} : { kind }),
  };
  const q = useQuery({
    queryKey: [...keys.cms.media, query],
    queryFn: () => api.cms.media.list(query),
    placeholderData: keepPreviousData,
  });
  const [dragging, setDragging] = useState(false);
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const f of files) await uploadFile(f);
      return files.length;
    },
    onSettled: () => void client.invalidateQueries({ queryKey: keys.cms.media }),
    onSuccess: (count) => toast(t('cms.media.uploaded', { count })),
  });
  const canUpload = can('cms-media:create');
  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    if (canUpload && e.dataTransfer.files.length) upload.mutate([...e.dataTransfer.files]);
  };
  const choose = (variant: 'primary' | 'outline') => (
    <Button
      variant={variant}
      icon="upload"
      busy={upload.isPending}
      onClick={() => file.current?.click()}
    >
      {upload.isPending ? t('cms.media.uploading') : t('cms.media.upload')}
    </Button>
  );

  return (
    <div
      className="flex min-h-[60vh] flex-col gap-5"
      onDragOver={(e) => {
        if (!canUpload) return;
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <PageHeader
        title={t('cms.media.title')}
        subtitle={`${t('cms.media.subtitle')} ${t('cms.media.types')}`}
        actions={
          canUpload && (
            <>
              {choose('primary')}
              <input
                ref={file}
                type="file"
                multiple
                accept={ACCEPT.all}
                className="sr-only"
                aria-label={t('cms.media.upload')}
                onChange={(e) => {
                  const files = [...(e.target.files ?? [])];
                  if (files.length) upload.mutate(files);
                  e.target.value = '';
                }}
              />
            </>
          )
        }
      />
      <FormError error={upload.error} />
      {dragging && (
        <p className="rounded-[14px] border-2 border-dashed border-brand bg-brand-wash px-4 py-6 text-center font-semibold text-brand">
          {t('cms.media.drop')}
        </p>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('cms.media.searchPlaceholder')}
          className="sm:max-w-[380px]"
        />
        <FilterTabs
          label={t('cms.media.kind')}
          value={kind}
          options={KINDS.map((k) => ({ value: k, label: t(`cms.media.kinds.${k}`) }))}
          onChange={(k) => list.setFilter('kind', k === 'all' ? undefined : k)}
        />
      </div>
      <Card className="min-w-0 overflow-hidden" aria-label={t('cms.media.title')}>
        {q.isPending ? (
          <Skeleton rows={4} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          list.activeFilterCount ? (
            <EmptyState
              icon="search"
              action={
                <Button variant="secondary" onClick={list.clearAll}>
                  {t('records.clear')}
                </Button>
              }
            >
              {t('cms.media.noMatch')}
            </EmptyState>
          ) : (
            <EmptyState icon="image" action={canUpload && choose('outline')}>
              {t('cms.media.empty')}
            </EmptyState>
          )
        ) : (
          <>
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(min(150px,42vw),1fr))] gap-3 p-3 sm:grid-cols-[repeat(auto-fill,minmax(180px,1fr))] sm:gap-4 sm:p-4">
              {q.data.data.map((m) => (
                <li key={m.id}>
                  <Link
                    to={`/cms/media/${m.id}`}
                    state={fromList}
                    aria-label={t('cms.media.open', { name: m.name })}
                    className="flex w-full flex-col overflow-hidden rounded-[12px] border border-line bg-surface text-ink no-underline hover:border-brand-muted"
                  >
                    <span className="flex aspect-[4/3] items-center justify-center bg-sunken">
                      <Thumb media={m} />
                    </span>
                    <span className="flex flex-col px-2.5 py-2">
                      <span className="truncate text-[13px] font-medium">{m.name}</span>
                      <span className="num text-[12px] text-faint">
                        {fileSize(m.size)}
                        {m.width && m.height ? ` · ${m.width}×${m.height}` : ''}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
            <Pagination
              page={list.page}
              limit={LIMIT}
              total={q.data.meta.total}
              onPage={list.setPage}
            />
          </>
        )}
      </Card>
    </div>
  );
}
