import { Fragment, useState, type MouseEvent, type ReactNode } from 'react';
import { useCan, useListState } from '@rawasi/react-hooks';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryKey,
} from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { TRASHES } from '@/api/keys';
import { Button, ButtonLink, IconButton } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { Select } from '@/components/Field';
import { FilterTabs, FilterTiles, SearchBox } from '@/components/Filters';
import { Icon, IconTile, type IconName } from '@/components/Icon';
import { Card, PageHeader, VisuallyHidden } from '@/components/Layout';
import { Pagination } from '@/components/Pagination';
// rawasi:feature spreadsheets
import { ExportButton } from '@/components/sheets/ExportButton';
import { ImportButton } from '@/components/sheets/ImportButton';
// rawasi:end spreadsheets
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { RowSwitch } from '@/components/Switch';
import { useToast } from '@/components/useToast';
import { useFromList, useFromPage } from './address';
import { LookupFilter } from './fields';
import { OrderDialog } from './OrderDialog';
import type { Column, Filter, Lead, ListQuery, Source } from './types';

const PUBLISHED = 'isPublished';
const keyOf = (f: Filter) => (f.kind === 'published' ? PUBLISHED : f.key);
/** One of its choices is always made: it says which rows these are, and hides none of them. */
const alwaysOne = (f: Filter) => f.kind === 'tiles' || (f.kind === 'tabs' && Boolean(f.usual));

/**
 * A module's records: the list (search, filters, 20 a page; a table on a computer, cards on a
 * phone), each opened on a page of its own (`RecordPage`, at `<to>/<id>`; a new one at
 * `<to>/new`), shown on the site or not from its row, put in order by dragging, and deleted after
 * asking. The address keeps the search and the filters, and the way back from a record too.
 */
export function RecordsPage<T extends { id: string }>({
  resource,
  queryKey,
  also = [],
  source,
  to,
  title,
  subtitle,
  back,
  add,
  empty,
  icon,
  lead,
  columns,
  filters = [],
  searchPlaceholder,
  siteLink,
  actions,
  extra,
  publish,
  order,
  // rawasi:feature spreadsheets
  imports = false,
  // rawasi:end spreadsheets
  removable,
  removeText,
  removeNote,
  children,
}: {
  /** The API's name for it: whose permissions its buttons need (`cities:create`). */
  resource: string;
  queryKey: QueryKey;
  /** Other lists one of them shows up in: read again once it is deleted. */
  also?: readonly QueryKey[];
  source: Source<T>;
  /**
   * Its own address: a record's is under it. Where the rows are records of other lists, each one's
   * page (it goes back here). Left out where a row is all there is to see of one.
   */
  to?: string | ((row: T) => string | undefined);
  title: string;
  subtitle?: ReactNode;
  back?: { to: string; label: string };
  /** «مدينة جديدة»; left out where none is added here. */
  add?: string;
  /** What the list is for, while it is empty. */
  empty: string;
  icon: IconName;
  lead: Lead<T>;
  columns: Column<T>[];
  filters?: Filter[];
  /** Left out where the API does not search. */
  searchPlaceholder?: string;
  /** Its own page on the site, or null while it has none. */
  siteLink?: (row: T) => string | null;
  /** More to press above the list. */
  actions?: ReactNode;
  /** More to press on a row (a call, a message). */
  extra?: (row: T) => ReactNode;
  /** Shows a row on the site or takes it off. */
  publish?: { of: (row: T) => boolean; save: (id: string, on: boolean) => Promise<unknown> };
  order?: { of: (row: T) => number; save: (id: string, position: number) => Promise<unknown> };
  // rawasi:feature spreadsheets
  /** Rows may come from an Excel or CSV file (the module has its sheet). */
  imports?: boolean;
  // rawasi:end spreadsheets
  removable?: (row: T) => boolean;
  /** What goes with it. */
  removeText?: string;
  /** More to know before one is deleted: what else it touches. */
  removeNote?: (row: T) => ReactNode;
  /** Between the filters and the list. */
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const fromList = useFromList();
  const fromPage = useFromPage(title);
  const list = useListState({
    searchParams: params,
    setSearchParams: (next) => setParams(next, { replace: true }),
    filterKeys: filters.map(keyOf),
  });
  /** What a filter waits for: «اختر المنطقة أولًا», while the one it is inside is not chosen. */
  const lockOf = (f: Filter) =>
    f.kind === 'lookup' && f.within && !list.filters[f.within.key]?.[0]
      ? f.within.locked
      : undefined;
  /** One change of the address: a filter, and what was chosen inside the one before it. */
  const pickRecord = (key: string, id: string | undefined) => {
    const next = new URLSearchParams(params);
    if (id) next.set(key, id);
    else next.delete(key);
    for (const f of filters) if (f.kind === 'lookup' && f.within?.key === key) next.delete(f.key);
    next.delete('page');
    setParams(next, { replace: true });
  };
  /** A search looks in every state, so it leaves the one pressed; one pressed since is kept. */
  const search = (text: string) => {
    const next = new URLSearchParams(params);
    if (text) next.set('search', text);
    else next.delete('search');
    if (!list.search)
      for (const f of filters) if (f.kind === 'tiles' && f.searched) next.delete(f.key);
    next.delete('page');
    setParams(next, { replace: true });
  };
  const picked: ListQuery = { search: list.search || undefined };
  for (const f of filters) {
    const value = list.filters[keyOf(f)]?.[0];
    if (f.kind === 'published') picked[PUBLISHED] = value ? value === 'true' : undefined;
    else if (f.kind === 'lookup') picked[f.key] = lockOf(f) ? undefined : value;
    else if (f.options.some((o) => o.value === value)) picked[f.key] = value;
    else if (f.kind === 'tiles') picked[f.key] = (list.search && f.searched) || f.usual;
    else picked[f.key] = f.kind === 'tabs' ? f.usual : undefined;
  }
  /** Rows may be hidden by what is searched or chosen: «لا نتائج», and not «لا شيء بعد». */
  const narrowed =
    Boolean(list.search) || filters.some((f) => !alwaysOne(f) && list.filters[keyOf(f)]);
  const query = { page: list.page, limit: list.limit, ...picked };
  const q = useQuery({
    queryKey: [...queryKey, query],
    queryFn: () => source.list(query),
    placeholderData: keepPreviousData,
  });
  const changed = () => client.invalidateQueries({ queryKey });

  const [removing, setRemoving] = useState<T | null>(null);
  const remove = useMutation({
    mutationFn: (r: T) => source.remove!(r.id),
    onSuccess: () => {
      void changed();
      for (const key of [...also, ...TRASHES]) void client.invalidateQueries({ queryKey: key });
      toast(t('common.remove.done'));
      setRemoving(null);
    },
  });
  const show = useMutation({
    mutationFn: ({ row, on }: { row: T; on: boolean }) => publish!.save(row.id, on),
    onSuccess: (_, { on }) => {
      toast(t(on ? 'records.shown' : 'records.hidden'));
      return changed();
    },
    onError: () => toast(t('records.notSaved')),
  });
  const [ordering, setOrdering] = useState(false);
  const mayChange = can(`${resource}:update`);
  const mayRemove = source.remove !== undefined && can(`${resource}:delete`);
  const total = q.data?.meta.total ?? 0;

  const pageOf = (r: T) => (typeof to === 'function' ? to(r) : to && `${to}/${r.id}`);
  const from = typeof to === 'function' ? fromPage : fromList;
  /** A press anywhere on a row opens it; one on what the row holds does only that. */
  const openRow = (e: MouseEvent<HTMLElement>, page: string) => {
    if ((e.target as HTMLElement).closest('a, button, input, select, label')) return;
    // Words being selected to copy, or a tab asked for: the link in the row does that.
    if (window.getSelection()?.toString()) return;
    void navigate(page, { state: from });
  };
  const adding = (variant: 'primary' | 'outline') =>
    add &&
    typeof to === 'string' &&
    can(`${resource}:create`) && (
      <ButtonLink to={`${to}/new`} state={fromList} icon="plus" variant={variant}>
        {add}
      </ButtonLink>
    );

  return (
    <>
      <PageHeader
        title={title}
        subtitle={subtitle}
        back={back}
        actions={
          <>
            {/* rawasi:feature spreadsheets */}
            <span className="hidden gap-2.5 empty:hidden sm:flex">
              {source.export && (
                <ExportButton
                  name={title}
                  download={(format) => source.export!({ ...picked, format })}
                />
              )}
              {imports && (
                <ImportButton resource={resource} name={title} onDone={() => void changed()} />
              )}
            </span>
            {/* rawasi:end spreadsheets */}
            {order && mayChange && total > 1 && (
              <Button variant="secondary" icon="swap" onClick={() => setOrdering(true)}>
                {t('records.order.action')}
              </Button>
            )}
            {actions}
            {adding('primary')}
          </>
        }
      />
      {filters.map(
        (f) =>
          f.kind === 'tiles' && (
            <FilterTiles
              key={f.key}
              label={f.label}
              value={picked[f.key] as string}
              options={f.options}
              onChange={(v) => list.setFilter(f.key, v === f.usual && !list.search ? undefined : v)}
            />
          ),
      )}
      <div className="flex flex-col gap-3 empty:hidden">
        <div className="flex flex-wrap items-center gap-3 empty:hidden">
          {searchPlaceholder && (
            <SearchBox
              value={list.search}
              onSearch={search}
              placeholder={searchPlaceholder}
              className="sm:max-w-[380px]"
            />
          )}
          {filters.map((f) => {
            if (f.kind === 'lookup') {
              const value = list.filters[f.key]?.[0];
              const quick = f.quick?.options.some((o) => o.value === value);
              return (
                <Fragment key={f.key}>
                  {f.quick && (
                    <FilterTabs
                      label={f.label}
                      value={quick ? value! : value ? '' : 'all'}
                      options={[{ value: 'all', label: f.all }, ...f.quick.options]}
                      onChange={(v) => pickRecord(f.key, v === 'all' ? undefined : v)}
                    />
                  )}
                  <LookupFilter
                    label={f.quick?.other ?? f.label}
                    all={f.all}
                    placeholder={f.quick?.other}
                    resource={f.resource}
                    read={f.read}
                    within={f.within && { [f.within.key]: list.filters[f.within.key]?.[0] }}
                    locked={lockOf(f)}
                    value={quick ? undefined : value}
                    onChange={(id) => pickRecord(f.key, id)}
                  />
                </Fragment>
              );
            }
            if (f.kind === 'select')
              return (
                <span key={f.key} className="min-w-[150px]">
                  <Select
                    aria-label={f.label}
                    value={(picked[f.key] as string | undefined) ?? ''}
                    onChange={(e) => list.setFilter(f.key, e.target.value || undefined)}
                  >
                    <option value="">{f.all}</option>
                    {f.options.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </Select>
                </span>
              );
            return null;
          })}
          {filters.map((f) => {
            if (f.kind !== 'tabs' && f.kind !== 'published') return null;
            const key = keyOf(f);
            const options =
              f.kind === 'published'
                ? [
                    { value: 'true', label: t('records.published.on') },
                    { value: 'false', label: t('records.published.off') },
                  ]
                : f.options;
            const value = list.filters[key]?.[0];
            const usual = f.kind === 'tabs' ? f.usual : undefined;
            const none = usual ?? 'all';
            return (
              <FilterTabs
                key={key}
                label={f.kind === 'published' ? t('records.published.label') : f.label}
                value={options.some((o) => o.value === value) ? value! : none}
                options={[
                  !usual && {
                    value: 'all',
                    // Beside another row of tabs, two «الكل» would not say which is which.
                    label:
                      f.kind === 'tabs'
                        ? (f.all ?? t('common.all'))
                        : t(
                            filters.some((o) => o.kind === 'tabs')
                              ? 'records.published.all'
                              : 'common.all',
                          ),
                  },
                  ...options,
                ].filter((o) => o !== false)}
                onChange={(v) => list.setFilter(key, v === none ? undefined : v)}
              />
            );
          })}
        </div>
        {children}
      </div>
      <Card className="min-w-0 overflow-hidden" aria-label={title}>
        {q.isPending ? (
          <Skeleton rows={6} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : q.data.data.length === 0 ? (
          narrowed ? (
            <EmptyState
              icon="search"
              action={
                <Button variant="secondary" onClick={list.clearAll}>
                  {t('records.clear')}
                </Button>
              }
            >
              {t('common.noMatch')}
            </EmptyState>
          ) : (
            <EmptyState icon={icon} action={adding('outline')}>
              {empty}
            </EmptyState>
          )
        ) : (
          <>
            {/* A row turns into a card on a phone (`.records`): the roles keep it a table to hear. */}
            <div className="relative md:overflow-x-auto">
              <table role="table" className="t records">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">
                      {lead.label}
                    </th>
                    {columns.map((c) => (
                      <th role="columnheader" scope="col" key={c.key}>
                        {c.label}
                      </th>
                    ))}
                    {publish && (
                      <th role="columnheader" scope="col">
                        {t('records.published.column')}
                      </th>
                    )}
                    <th role="columnheader" scope="col">
                      <VisuallyHidden>{t('records.actions')}</VisuallyHidden>
                    </th>
                  </tr>
                </thead>
                <tbody role="rowgroup">
                  {q.data.data.map((r) => {
                    const name = lead.title(r);
                    const link = siteLink?.(r) ?? null;
                    const page = pageOf(r);
                    return (
                      <tr
                        role="row"
                        key={r.id}
                        className={page && 'cursor-pointer'}
                        onClick={page ? (e) => openRow(e, page) : undefined}
                      >
                        <th role="rowheader" scope="row">
                          <LeadCell row={r} lead={lead} icon={icon} to={page} from={from} />
                        </th>
                        {columns.map((c) => (
                          <td
                            role="cell"
                            key={c.key}
                            data-phone={c.phone ?? 'label'}
                            data-label={c.label}
                            className={c.className}
                          >
                            {c.cell(r)}
                          </td>
                        ))}
                        {publish && (
                          <td
                            role="cell"
                            data-phone="label"
                            data-label={t('records.published.column')}
                          >
                            <RowSwitch
                              checked={publish.of(r)}
                              label={t('records.published.of', { name })}
                              disabled={!mayChange}
                              busy={show.isPending && show.variables.row.id === r.id}
                              onChange={(on) => show.mutate({ row: r, on })}
                            />
                          </td>
                        )}
                        <td role="cell" data-phone="actions">
                          <span className="flex justify-end gap-1.5">
                            {extra?.(r)}
                            {link && (
                              <a
                                href={link}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={t('records.onSite', { name })}
                                title={t('records.onSite', { name })}
                                className="inline-flex size-11 items-center justify-center rounded-[10px] text-ink-2 hover:bg-sunken"
                              >
                                <Icon name="external" size={18} />
                              </a>
                            )}
                            {mayRemove && (removable?.(r) ?? true) && (
                              <IconButton
                                icon="trash"
                                tone="danger"
                                className="border-0 bg-transparent"
                                label={t('records.remove', { name })}
                                onClick={() => {
                                  remove.reset();
                                  setRemoving(r);
                                }}
                              />
                            )}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={list.page} limit={list.limit} total={total} onPage={list.setPage} />
          </>
        )}
      </Card>
      {ordering && order && (
        <OrderDialog
          title={t('records.order.title', { name: title })}
          source={source}
          queryKey={queryKey}
          query={picked}
          nameOf={lead.title}
          positionOf={order.of}
          save={order.save}
          onClose={() => setOrdering(false)}
        />
      )}
      <ConfirmDialog
        open={removing !== null}
        title={t('records.removeTitle', { name: removing ? lead.title(removing) : '' })}
        text={removeText ?? t('common.remove.text')}
        confirm={t('common.remove.confirm')}
        busy={remove.isPending}
        error={remove.error}
        onConfirm={() => removing && remove.mutate(removing)}
        onClose={() => setRemoving(null)}
      >
        {removing && removeNote?.(removing)}
      </ConfirmDialog>
    </>
  );
}

function LeadCell<T>({
  row,
  lead,
  icon,
  to,
  from,
}: {
  row: T;
  lead: Lead<T>;
  icon: IconName;
  to: string | undefined;
  /** The way back, handed to its page. */
  from: unknown;
}) {
  const picture = lead.picture?.(row);
  const note = lead.note?.(row);
  return (
    <span className="flex min-w-0 items-center gap-3">
      {picture ? (
        <img
          src={picture}
          alt=""
          loading="lazy"
          className="size-10 shrink-0 rounded-[10px] border border-line bg-sunken object-cover"
        />
      ) : (
        <IconTile name={lead.icon?.(row) ?? icon} size="sm" />
      )}
      <span className="flex min-w-0 flex-col">
        <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
          {to ? (
            <Link
              to={to}
              state={from}
              className="text-[14.5px] font-semibold text-ink no-underline hover:text-brand hover:underline"
            >
              {lead.title(row)}
            </Link>
          ) : (
            <span className="text-[14.5px] font-semibold">{lead.title(row)}</span>
          )}
          {lead.mark?.(row)}
        </span>
        {note && <span className="text-[12.5px] font-normal text-faint">{note}</span>}
      </span>
    </span>
  );
}
