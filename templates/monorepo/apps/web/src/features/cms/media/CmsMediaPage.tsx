import { useRef, useState, type DragEvent } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { CmsMedia } from '@starter/api-types';
import { fileSize } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Icon } from '@/components/Icon';
import { Card, PageHeader } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { Panel } from '@/components/Panel';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';

const KINDS = ['all', 'image', 'document'] as const;
type Kind = (typeof KINDS)[number];
const FILTERS = ['kind'] as const;

/** The site's images and PDFs: upload (a button or a drop), search, alt text, delete. */
export function CmsMediaPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const kind: Kind = KINDS.find((k) => k === list.filters.kind?.[0]) ?? 'all';
  const query = {
    page: list.page,
    limit: 24,
    search: list.search || undefined,
    ...(kind === 'all' ? {} : { kind }),
  };
  const q = useQuery({
    queryKey: [...keys.cms.media, query],
    queryFn: () => api.cms.media.list(query),
    placeholderData: keepPreviousData,
  });
  const [open, setOpen] = useState<CmsMedia | null>(null);
  const [dragging, setDragging] = useState(false);
  const upload = useMutation({
    mutationFn: async (files: File[]) => {
      for (const f of files) await api.cms.media.upload(f, { name: f.name });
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

  return (
    <div
      className="flex flex-col gap-5"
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
              <Button icon="upload" busy={upload.isPending} onClick={() => file.current?.click()}>
                {upload.isPending ? t('cms.media.uploading') : t('cms.media.upload')}
              </Button>
              <input
                ref={file}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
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
        />
        <FilterTabs
          label={t('cms.media.kind')}
          value={kind}
          options={KINDS.map((k) => ({ value: k, label: t(`cms.media.kinds.${k}`) }))}
          onChange={(k) => list.setFilter('kind', k === 'all' ? undefined : k)}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Card className="min-w-0 flex-[999_1_560px] p-3" aria-label={t('cms.media.title')}>
          {q.isPending ? (
            <Skeleton rows={4} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>
              {list.activeFilterCount ? t('cms.media.noMatch') : t('cms.media.empty')}
            </EmptyState>
          ) : (
            <>
              <ul className="grid grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-3">
                {q.data.data.map((m) => (
                  <li key={m.id}>
                    <button
                      type="button"
                      onClick={() => setOpen(m)}
                      aria-label={t('cms.media.open', { name: m.name })}
                      className={`flex w-full flex-col overflow-hidden rounded-[12px] border bg-surface text-start ${open?.id === m.id ? 'border-brand' : 'border-line hover:border-brand-muted'}`}
                    >
                      <span className="flex aspect-[4/3] items-center justify-center bg-sunken">
                        {m.mime.startsWith('image/') ? (
                          <img
                            src={m.url}
                            alt=""
                            loading="lazy"
                            className="size-full object-cover"
                          />
                        ) : (
                          <Icon name="page" size={36} className="text-faint" />
                        )}
                      </span>
                      <span className="flex flex-col px-2.5 py-2">
                        <span className="truncate text-[13px] font-medium">{m.name}</span>
                        <span className="num text-[12px] text-faint">
                          {fileSize(m.size)}
                          {m.width && m.height ? ` · ${m.width}×${m.height}` : ''}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <Pagination
                page={list.page}
                limit={24}
                total={q.data.meta.total}
                onPage={list.setPage}
              />
            </>
          )}
        </Card>
        {open && <MediaDetails key={open.id} media={open} onClose={() => setOpen(null)} />}
      </div>
    </div>
  );
}

function MediaDetails({ media, onClose }: { media: CmsMedia; onClose: () => void }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [values, setValues] = useState({ name: media.name, alt: media.alt });
  const [removing, setRemoving] = useState(false);
  const save = useMutation({
    mutationFn: () =>
      api.cms.media.update(media.id, { name: values.name.trim(), alt: values.alt.trim() }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.media });
      toast(t('cms.media.saved'));
    },
  });
  const remove = useMutation({
    mutationFn: () => api.cms.media.remove(media.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.media });
      toast(t('cms.media.remove.done'));
      onClose();
    },
  });
  const copy = () => {
    void navigator.clipboard?.writeText(media.url).then(() => toast(t('cms.media.copied')));
  };
  const image = media.mime.startsWith('image/');
  const editable = can('cms-media:update');

  return (
    <Panel title={t('cms.media.details')} onClose={onClose}>
      {image ? (
        <img
          src={media.url}
          alt={media.alt}
          className="max-h-60 w-full rounded-[10px] bg-sunken object-contain"
        />
      ) : (
        <a
          href={media.url}
          target="_blank"
          rel="noreferrer"
          className="flex items-center gap-2 text-brand"
        >
          <Icon name="page" />
          {media.name}
        </a>
      )}
      <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-[13px]">
        <dt className="text-faint">{t('cms.media.size')}</dt>
        <dd className="num">{fileSize(media.size)}</dd>
        {media.width && media.height ? (
          <>
            <dt className="text-faint">{t('cms.media.dimensions')}</dt>
            <dd className="num">
              {media.width}×{media.height}
            </dd>
          </>
        ) : null}
      </dl>
      <form
        noValidate
        className="flex flex-col gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (values.name.trim()) save.mutate();
        }}
      >
        <Field label={t('cms.media.name')}>
          {(p) => (
            <Input
              {...p}
              value={values.name}
              readOnly={!editable}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
            />
          )}
        </Field>
        {image && (
          <Field label={t('cms.media.alt')} hint={t('cms.media.altHint')}>
            {(p) => (
              <Input
                {...p}
                value={values.alt}
                readOnly={!editable}
                onChange={(e) => setValues({ ...values, alt: e.target.value })}
              />
            )}
          </Field>
        )}
        <FormError error={save.error} />
        <span className="flex flex-wrap gap-2">
          {editable && (
            <Button type="submit" busy={save.isPending}>
              {t('common.save')}
            </Button>
          )}
          <Button variant="secondary" icon="link" onClick={copy}>
            {t('cms.media.copy')}
          </Button>
          {can('cms-media:delete') && (
            <Button
              variant="ghost"
              icon="trash"
              onClick={() => {
                remove.reset();
                setRemoving(true);
              }}
            >
              {t('common.delete')}
            </Button>
          )}
        </span>
      </form>
      <ConfirmDialog
        open={removing}
        title={t('cms.media.remove.title', { name: media.name })}
        text={t('cms.media.remove.text')}
        confirm={t('cms.media.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => remove.mutate()}
        onClose={() => setRemoving(false)}
      />
    </Panel>
  );
}
