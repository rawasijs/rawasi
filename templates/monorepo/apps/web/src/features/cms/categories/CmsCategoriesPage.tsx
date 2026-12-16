import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { CmsCategory } from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input, Select, Textarea } from '@/components/Field';
import { FilterTabs, SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { Panel } from '@/components/Panel';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

const FILTERS = ['locale'] as const;

/** The blog's categories, per language: search, add, change, delete one that holds no post. */
export function CmsCategoriesPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: FILTERS,
  });
  const locale = SITE_LOCALES.find((l) => l === list.filters.locale?.[0]);
  const query = {
    page: list.page,
    limit: list.limit,
    search: list.search || undefined,
    ...(locale ? { locale } : {}),
  };
  const q = useQuery({
    queryKey: [...keys.cms.categories, query],
    queryFn: () => api.cms.categories.list(query),
    placeholderData: keepPreviousData,
  });
  const [editing, setEditing] = useState<CmsCategory | 'new' | null>(null);
  const [removing, setRemoving] = useState<CmsCategory | null>(null);
  const remove = useMutation({
    mutationFn: (c: CmsCategory) => api.cms.categories.remove(c.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.categories });
      toast(t('cms.categories.remove.done'));
      setRemoving(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t('cms.categories.title')}
        subtitle={t('cms.categories.subtitle')}
        actions={
          can('cms-categories:create') && (
            <Button icon="plus" onClick={() => setEditing('new')}>
              {t('cms.categories.add')}
            </Button>
          )
        }
      />
      <div className="flex flex-wrap items-center gap-3">
        <SearchBox
          value={list.search}
          onSearch={list.setSearch}
          placeholder={t('cms.categories.searchPlaceholder')}
        />
        <FilterTabs
          label={t('cms.language')}
          value={locale ?? 'all'}
          options={[
            { value: 'all', label: t('cms.states.all') },
            ...SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) })),
          ]}
          onChange={(l) => list.setFilter('locale', l === 'all' ? undefined : l)}
        />
      </div>
      <div className="flex flex-wrap items-start gap-4">
        <Card
          className="min-w-0 flex-[999_1_560px] overflow-hidden"
          aria-label={t('cms.categories.title')}
        >
          {q.isPending ? (
            <Skeleton rows={4} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>
              {list.activeFilterCount ? t('cms.categories.noMatch') : t('cms.categories.empty')}
            </EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[560px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '48%' }}>
                        {t('cms.categories.name')}
                      </th>
                      <th scope="col" style={{ width: '18%' }}>
                        {t('cms.language')}
                      </th>
                      <th scope="col" style={{ width: '20%' }}>
                        {t('nav.cmsPosts')}
                      </th>
                      <th scope="col" style={{ width: '14%' }}>
                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((c) => (
                      <tr key={c.id}>
                        <th scope="row">
                          <span className="flex flex-col">
                            <span className="font-semibold">{c.name}</span>
                            <span className="text-[12.5px] font-normal text-faint">
                              <bdi>{c.slug}</bdi>
                            </span>
                          </span>
                        </th>
                        <td>{t(`cms.locales.${c.locale}`)}</td>
                        <td className="num text-muted">
                          {t('cms.categories.posts', { count: c.postsCount })}
                        </td>
                        <td>
                          <span className="flex justify-end gap-1.5">
                            {can('cms-categories:update') && (
                              <IconButton
                                icon="edit"
                                label={`${t('common.edit')} ${c.name}`}
                                onClick={() => setEditing(c)}
                              />
                            )}
                            {can('cms-categories:delete') && (
                              <IconButton
                                icon="trash"
                                tone="danger"
                                label={`${t('common.delete')} ${c.name}`}
                                onClick={() => {
                                  remove.reset();
                                  setRemoving(c);
                                }}
                              />
                            )}
                          </span>
                        </td>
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
        {editing && (
          <CategoryForm
            key={editing === 'new' ? 'new' : editing.id}
            category={editing === 'new' ? undefined : editing}
            onClose={() => setEditing(null)}
          />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t('cms.categories.remove.title', { name: removing?.name ?? '' })}
        text={t('cms.categories.remove.text')}
        confirm={t('cms.categories.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

function CategoryForm({ category, onClose }: { category?: CmsCategory; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [values, setValues] = useState({
    name: category?.name ?? '',
    slug: category?.slug ?? '',
    description: category?.description ?? '',
    locale: category?.locale ?? 'ar',
  });
  const save = useMutation({
    mutationFn: () => {
      const body = {
        name: values.name.trim(),
        ...(values.slug.trim() ? { slug: values.slug.trim() } : {}),
        description: values.description.trim() || null,
      };
      return category
        ? api.cms.categories.update(category.id, body)
        : api.cms.categories.create({ ...body, locale: values.locale });
    },
    onSuccess: (saved) => {
      void client.invalidateQueries({ queryKey: keys.cms.categories });
      toast(
        category
          ? t('cms.categories.form.saved')
          : t('cms.categories.form.created', { name: saved.name }),
      );
      onClose();
    },
  });
  return (
    <Panel
      title={
        category
          ? t('cms.categories.form.editTitle', { name: category.name })
          : t('cms.categories.form.newTitle')
      }
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (values.name.trim()) save.mutate();
        }}
      >
        <Field label={t('cms.categories.name')} error={fieldError(save.error, 'name')}>
          {(p) => (
            <Input
              {...p}
              value={values.name}
              onChange={(e) => setValues({ ...values, name: e.target.value })}
            />
          )}
        </Field>
        <Field
          label={t('cms.categories.slug')}
          hint={t('cms.slugHint')}
          error={fieldError(save.error, 'slug')}
        >
          {(p) => (
            <Input
              {...p}
              dir="auto"
              value={values.slug}
              onChange={(e) => setValues({ ...values, slug: e.target.value })}
            />
          )}
        </Field>
        {!category && (
          <Field label={t('cms.language')}>
            {(p) => (
              <Select
                {...p}
                value={values.locale}
                onChange={(e) =>
                  setValues({ ...values, locale: e.target.value === 'en' ? 'en' : 'ar' })
                }
              >
                {SITE_LOCALES.map((l) => (
                  <option key={l} value={l}>
                    {t(`cms.locales.${l}`)}
                  </option>
                ))}
              </Select>
            )}
          </Field>
        )}
        <Field
          label={`${t('cms.categories.description')} ${t('common.optional')}`}
          error={fieldError(save.error, 'description')}
        >
          {(p) => (
            <Textarea
              {...p}
              rows={2}
              value={values.description}
              onChange={(e) => setValues({ ...values, description: e.target.value })}
            />
          )}
        </Field>
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending} disabled={!values.name.trim()}>
          {category ? t('common.save') : t('cms.categories.form.submitNew')}
        </Button>
      </form>
    </Panel>
  );
}
