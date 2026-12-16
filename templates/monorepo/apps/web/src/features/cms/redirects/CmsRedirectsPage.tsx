import { useState } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { CmsRedirect } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { SearchBox } from '@/components/Filters';
import { Card, PageHeader, TableBox, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
import { Panel } from '@/components/Panel';
import { EmptyState, ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';

/** Old addresses and where the site sends their visitors (301): add, change, delete. */
export function CmsRedirectsPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
  });
  const query = { page: list.page, limit: list.limit, search: list.search || undefined };
  const q = useQuery({
    queryKey: [...keys.cms.redirects, query],
    queryFn: () => api.cms.redirects.list(query),
    placeholderData: keepPreviousData,
  });
  const [editing, setEditing] = useState<CmsRedirect | 'new' | null>(null);
  const [removing, setRemoving] = useState<CmsRedirect | null>(null);
  const remove = useMutation({
    mutationFn: (r: CmsRedirect) => api.cms.redirects.remove(r.id),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.redirects });
      toast(t('cms.redirects.remove.done'));
      setRemoving(null);
    },
  });

  return (
    <>
      <PageHeader
        title={t('cms.redirects.title')}
        subtitle={t('cms.redirects.subtitle')}
        actions={
          can('cms-redirects:create') && (
            <Button icon="plus" onClick={() => setEditing('new')}>
              {t('cms.redirects.add')}
            </Button>
          )
        }
      />
      <p className="max-w-3xl rounded-[10px] bg-brand-wash px-3.5 py-2.5 text-[13.5px] text-ink-2">
        {t('cms.redirects.note')}
      </p>
      <SearchBox
        value={list.search}
        onSearch={list.setSearch}
        placeholder={t('cms.redirects.searchPlaceholder')}
      />
      <div className="flex flex-wrap items-start gap-4">
        <Card
          className="min-w-0 flex-[999_1_560px] overflow-hidden"
          aria-label={t('cms.redirects.title')}
        >
          {q.isPending ? (
            <Skeleton rows={4} />
          ) : q.isError ? (
            <ErrorState error={q.error} onRetry={() => void q.refetch()} />
          ) : q.data.data.length === 0 ? (
            <EmptyState>
              {list.search ? t('cms.redirects.noMatch') : t('cms.redirects.empty')}
            </EmptyState>
          ) : (
            <>
              <TableBox>
                <table className="t min-w-[560px]">
                  <thead>
                    <tr>
                      <th scope="col" style={{ width: '43%' }}>
                        {t('cms.redirects.from')}
                      </th>
                      <th scope="col" style={{ width: '43%' }}>
                        {t('cms.redirects.to')}
                      </th>
                      <th scope="col" style={{ width: '14%' }}>
                        <VisuallyHidden>{t('common.edit')}</VisuallyHidden>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {q.data.data.map((r) => (
                      <tr key={r.id}>
                        <th scope="row">
                          <bdi dir="ltr">{r.fromPath}</bdi>
                        </th>
                        <td>
                          <bdi dir="ltr">{r.toPath}</bdi>
                        </td>
                        <td>
                          <span className="flex justify-end gap-1.5">
                            {can('cms-redirects:update') && (
                              <IconButton
                                icon="edit"
                                label={`${t('common.edit')} ${r.fromPath}`}
                                onClick={() => setEditing(r)}
                              />
                            )}
                            {can('cms-redirects:delete') && (
                              <IconButton
                                icon="trash"
                                tone="danger"
                                label={`${t('common.delete')} ${r.fromPath}`}
                                onClick={() => {
                                  remove.reset();
                                  setRemoving(r);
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
          <RedirectForm
            key={editing === 'new' ? 'new' : editing.id}
            redirect={editing === 'new' ? undefined : editing}
            onClose={() => setEditing(null)}
          />
        )}
      </div>
      <ConfirmDialog
        open={removing !== null}
        title={t('cms.redirects.remove.title', { name: removing?.fromPath ?? '' })}
        text={t('cms.redirects.remove.text')}
        confirm={t('cms.redirects.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}

function RedirectForm({ redirect, onClose }: { redirect?: CmsRedirect; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [values, setValues] = useState({
    fromPath: redirect?.fromPath ?? '',
    toPath: redirect?.toPath ?? '',
  });
  const save = useMutation({
    mutationFn: () => {
      const body = { fromPath: values.fromPath.trim(), toPath: values.toPath.trim() };
      return redirect
        ? api.cms.redirects.update(redirect.id, body)
        : api.cms.redirects.create(body);
    },
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.redirects });
      toast(redirect ? t('cms.redirects.form.saved') : t('cms.redirects.form.created'));
      onClose();
    },
  });
  const ok = values.fromPath.trim() && values.toPath.trim();
  return (
    <Panel
      title={redirect ? t('cms.redirects.form.editTitle') : t('cms.redirects.form.newTitle')}
      onClose={onClose}
    >
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          if (ok) save.mutate();
        }}
      >
        <Field
          label={t('cms.redirects.from')}
          hint={t('cms.redirects.fromHint')}
          error={fieldError(save.error, 'fromPath')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              className="text-end"
              placeholder="/old-page"
              value={values.fromPath}
              onChange={(e) => setValues({ ...values, fromPath: e.target.value })}
            />
          )}
        </Field>
        <Field
          label={t('cms.redirects.to')}
          hint={t('cms.redirects.toHint')}
          error={fieldError(save.error, 'toPath')}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              className="text-end"
              value={values.toPath}
              onChange={(e) => setValues({ ...values, toPath: e.target.value })}
            />
          )}
        </Field>
        <FormError error={save.error} />
        <Button type="submit" busy={save.isPending} disabled={!ok}>
          {redirect ? t('common.save') : t('cms.redirects.form.submitNew')}
        </Button>
      </form>
    </Panel>
  );
}
