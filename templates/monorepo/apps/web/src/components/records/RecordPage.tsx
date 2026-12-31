import { useState, type ReactNode } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { isHttpError } from '@rawasi/http';
import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams } from 'react-router';
import { ago, instantDate } from '@starter/shared';
import { TRASHES } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Facts } from '@/components/Facts';
import { Card, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useWayBack, type ListLink } from './address';
import { AGAIN, type PageForm } from './useRecord';

export type { ListLink } from './address';

/**
 * The record the address asks for (`/cities/<id>`), read when it is opened; at `/cities/new`, a
 * new one. What it draws (given the record, and the way back to its list) starts again for each:
 * a form keeps what is typed in its own state.
 */
export function OpenRecord<T extends { id: string }>({
  queryKey,
  read,
  back,
  children,
}: {
  queryKey: QueryKey;
  read: (id: string) => Promise<T>;
  /** Its list: its address, and its name. Opened from another page, it goes back there. */
  back: ListLink;
  children: (row: T | undefined, back: ListLink) => ReactNode;
}) {
  const { t } = useTranslation();
  const { id } = useParams();
  const wayBack = useWayBack(back);
  const q = useQuery({
    queryKey: [...queryKey, id],
    queryFn: () => read(id!),
    enabled: Boolean(id),
    // As it is now, not as the last person to open it here left it.
    gcTime: 0,
  });
  if (!id) return <Keyed key="new">{children(undefined, wayBack)}</Keyed>;
  if (q.data) return <Keyed key={id}>{children(q.data, wayBack)}</Keyed>;
  const missing = isHttpError(q.error) && (q.error.status === 404 || q.error.status === 400);
  return (
    <>
      <PageHeader
        back={wayBack}
        title={
          missing ? (
            t('records.missing')
          ) : (
            <span className="inline-block h-7 w-52 max-w-full animate-pulse rounded-md bg-line-soft align-middle" />
          )
        }
      />
      <Card>
        {missing ? (
          <EmptyState
            icon="search"
            action={
              <ButtonLink to={wayBack.to} state={wayBack.state} variant="secondary">
                {wayBack.label}
              </ButtonLink>
            }
          >
            {t('records.missingText')}
          </EmptyState>
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <Skeleton rows={6} />
        )}
      </Card>
    </>
  );
}

const Keyed = ({ children }: { children: ReactNode }) => children;

/**
 * One record on a page of its own, the whole width of it: the way back to its list as it was left,
 * what it is and what may be done with it above, its sections, what is known of it beside them, and
 * the save in sight below. Someone who may only look sees the same page with nothing to type in.
 */
export function RecordPage({
  resource,
  queryKey,
  also = [],
  row,
  form,
  back,
  title,
  mark,
  subtitle,
  actions,
  submit,
  again = false,
  editable = true,
  remove,
  aside,
  before,
  after,
  story,
  children,
}: {
  /** Whose permissions it needs (`cities:create`, `:update`, `:delete`). */
  resource: string;
  /** The list it is in. */
  queryKey: QueryKey;
  /** Other lists it shows up in: read again once it is deleted. */
  also?: readonly QueryKey[];
  /** The saved record, or none for a new one. */
  row: { id: string } | undefined;
  /** Left out where there is nothing to type (a message). */
  form?: PageForm;
  /** Left out where it is in no list (the organization itself), and the menu leads to it. */
  back?: ListLink;
  title: ReactNode;
  /** Beside the title: its state, in a chip. */
  mark?: ReactNode;
  subtitle?: ReactNode;
  /** What may be done with it, beside its delete. */
  actions?: ReactNode;
  /** The words that save a new one: «أضف». */
  submit?: string;
  /** A new one may be saved and another started at once (a list being filled); in these words. */
  again?: boolean | string;
  /** One of them that is never changed (a role the app owns). */
  editable?: boolean;
  /** Left out where it is not deleted. Its words, where «حذف» is not what is done. */
  remove?:
    | false
    | {
        run: () => Promise<unknown>;
        title: string;
        text?: string;
        /** More to know first: what else it touches. */
        note?: ReactNode;
        /** It cannot be deleted now, and `note` says why. */
        stopped?: boolean;
        done?: string;
        label?: string;
        confirm?: string;
      };
  /** What is known of it, its state, its files: beside its fields where there is room. */
  aside?: ReactNode;
  before?: ReactNode;
  /** What is not part of the save (its people, its history), under the fields. */
  after?: ReactNode;
  /** What happened with it since, read last: under all of this on a phone, `aside` too. */
  story?: ReactNode;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const removing = useMutation({
    mutationFn: async () => remove && remove.run(),
    onSuccess: async () => {
      toast((remove && remove.done) || t('common.remove.done'));
      // Its own question is not asked again: there is nothing left to answer it.
      void client.invalidateQueries({
        queryKey,
        predicate: (q) => q.queryKey[queryKey.length] !== row?.id,
      });
      for (const key of [...also, ...TRASHES]) void client.invalidateQueries({ queryKey: key });
      await navigate(back?.to ?? '/', { replace: true, state: back?.state });
    },
  });
  const may = editable && can(`${resource}:${row ? 'update' : 'create'}`);
  if (!row && !may)
    return (
      <>
        <PageHeader back={back} title={title} />
        <Card>
          <EmptyState icon="lock">{t('errors.FORBIDDEN')}</EmptyState>
        </Card>
      </>
    );
  return (
    <div data-record className="flex min-w-0 flex-col gap-5">
      <PageHeader
        back={back}
        title={
          <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
            {title}
            {mark}
          </span>
        }
        subtitle={subtitle}
        actions={
          (actions || (row && remove && can(`${resource}:delete`))) && (
            <>
              {actions}
              {row && remove && can(`${resource}:delete`) && (
                <Button
                  variant="secondary"
                  icon="trash"
                  className="text-danger"
                  onClick={() => {
                    removing.reset();
                    setAsking(true);
                  }}
                >
                  {remove.label ?? t('common.delete')}
                </Button>
              )}
            </>
          )
        }
      />
      <div
        className={
          aside
            ? `grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(300px,360px)] ${story ? 'xl:grid-rows-[auto_1fr]' : ''}`
            : 'flex min-w-0 flex-col gap-5'
        }
      >
        <div className="flex min-w-0 flex-col gap-5">
          {before}
          {form ? (
            <form id={form.id} noValidate onSubmit={form.submit}>
              <fieldset disabled={!may} className="flex min-w-0 flex-col gap-5">
                {children}
              </fieldset>
            </form>
          ) : (
            children
          )}
          {after}
        </div>
        {aside && (
          <aside
            className={`flex min-w-0 flex-col gap-5 ${story ? 'xl:col-start-2 xl:row-span-2 xl:row-start-1' : ''}`}
          >
            {aside}
          </aside>
        )}
        {story && <div className="flex min-w-0 flex-col gap-5 xl:col-start-1">{story}</div>}
      </div>
      {form && may && (
        <SaveBar
          form={form.id}
          dirty={form.dirty}
          busy={form.busy || removing.isPending}
          error={form.failure}
          mend={form.mend}
          onUndo={form.undo}
          fresh={
            row
              ? undefined
              : {
                  submit: submit ?? t('common.add'),
                  beside: (
                    <>
                      {again && (
                        <Button
                          type="submit"
                          form={form.id}
                          value={AGAIN}
                          variant="secondary"
                          disabled={form.busy}
                        >
                          {again === true ? t('records.again') : again}
                        </Button>
                      )}
                      {back && (
                        <ButtonLink to={back.to} state={back.state} variant="ghost">
                          {t('common.cancel')}
                        </ButtonLink>
                      )}
                    </>
                  ),
                }
          }
        />
      )}
      {remove && (
        <ConfirmDialog
          open={asking}
          title={remove.title}
          text={remove.text ?? t('common.remove.text')}
          confirm={remove.confirm ?? t('common.remove.confirm')}
          stopped={remove.stopped}
          busy={removing.isPending}
          error={removing.error}
          onConfirm={() => removing.mutate()}
          onClose={() => setAsking(false)}
        >
          {asking && remove.note}
        </ConfirmDialog>
      )}
    </div>
  );
}

/**
 * Fields that belong together, on a card: as many side by side as there is room for. `wide` ones
 * (a long text, a switch) take the whole line.
 */
export function FormSection({
  title,
  hint,
  children,
}: {
  title?: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card
      as="section"
      aria-label={title}
      className="@container flex min-w-0 flex-col gap-4 p-4 sm:p-5"
    >
      {title && (
        <div className="flex flex-col gap-0.5">
          <h2 className="font-display text-[16.5px] font-semibold">{title}</h2>
          {hint && <p className="text-[13.5px] text-muted">{hint}</p>}
        </div>
      )}
      <div className="grid items-start gap-x-4 gap-y-4 @xl:grid-cols-2 @5xl:grid-cols-3">
        {children}
      </div>
    </Card>
  );
}

/**
 * A card beside a record's fields: what is known of it, its state, its files. With nothing in it
 * (the files, for someone who may not see them) it is not there.
 */
export function AsideCard({
  title,
  mark,
  children,
}: {
  title?: string;
  /** Beside the title: its state, in a chip. */
  mark?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card
      as="section"
      aria-label={title}
      className="flex min-w-0 flex-col gap-3 p-4 empty:hidden sm:p-5"
    >
      {title && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[15.5px] font-semibold">{title}</h2>
          {mark}
        </div>
      )}
      {children}
    </Card>
  );
}

/** What is known of a saved record that is not typed: its own facts, then its dates. */
export function AboutCard({
  row,
  facts = [],
  children,
}: {
  row: { createdAt: string; updatedAt?: string };
  facts?: readonly (readonly [string, ReactNode])[];
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <AsideCard title={t('records.about')}>
      <Facts
        facts={[
          ...facts,
          [t('records.created'), instantDate(row.createdAt)],
          [t('records.updated'), row.updatedAt && ago(row.updatedAt)],
        ]}
      />
      {children}
    </AsideCard>
  );
}
