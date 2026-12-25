import { useMemo, useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { CmsMenu } from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { FilterTabs } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { SaveBar } from '@/components/SaveBar';
import { SortableList } from '@/components/Sortable';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { sameData } from '@/lib/same';
import { removeItem, replaceItem } from '../editing';
import { LinkDialog, type PickedLink } from '../links/LinkDialog';
import { LinksOf } from '../links/LinksOf';
import { refreshSources } from '../links/queries';
import { MenuLink } from './MenuLink';
import { itemsOf, menuId, newRow, rowsOf, type MenuRow } from './rows';

const MENUS = ['header', 'footer'] as const;

/** The site's header and footer menus in each language: links and links under them, in order. */
export function CmsMenusPage() {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: keys.cms.menus,
    queryFn: api.cms.menus.list,
    refetchOnWindowFocus: false,
  });
  return (
    <>
      <PageHeader title={t('cms.menus.title')} subtitle={t('cms.menus.subtitle')} />
      {q.isPending ? (
        <Card className="p-[18px]">
          <Skeleton rows={3} />
        </Card>
      ) : q.isError ? (
        <Card className="p-[18px]">
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </Card>
      ) : (
        <MenusEditor initial={q.data} />
      )}
    </>
  );
}

/**
 * Every menu while it is changed. Going from one to another loses nothing, and one save keeps all
 * that changed.
 */
function MenusEditor({ initial }: { initial: CmsMenu[] }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [saved, setSaved] = useState(initial);
  const [drafts, setDrafts] = useState<Record<string, MenuRow[]>>(() =>
    Object.fromEntries(initial.map((m) => [menuId(m), rowsOf(m.items)])),
  );
  /** The menu the API refused: its errors are its links' and no other's. */
  const [refused, setRefused] = useState<string | null>(null);
  /** The dialog for a new link, under another's or on its own. */
  const [adding, setAdding] = useState<{ under?: string } | null>(null);
  const [fresh, setFresh] = useState<string | null>(null);

  const key = MENUS.find((m) => m === params.get('menu')) ?? 'header';
  const locale = SITE_LOCALES.find((l) => l === params.get('locale')) ?? 'ar';
  const open = (menu: Pick<CmsMenu, 'key' | 'locale'>) =>
    setParams({ menu: menu.key, locale: menu.locale }, { replace: true });
  const id = menuId({ key, locale });
  const rows = drafts[id] ?? [];
  const setRows = (next: MenuRow[]) => setDrafts((d) => ({ ...d, [id]: next }));

  const changed = useMemo(
    () =>
      saved.filter((m) => !sameData(itemsOf(drafts[menuId(m)] ?? []), itemsOf(rowsOf(m.items)))),
    [saved, drafts],
  );
  const save = useMutation({
    mutationFn: async () => {
      setRefused(null);
      for (const menu of changed) {
        try {
          const now = await api.cms.menus.save(
            menu.key,
            menu.locale,
            itemsOf(drafts[menuId(menu)] ?? []),
          );
          setSaved((list) => list.map((m) => (menuId(m) === menuId(now) ? now : m)));
        } catch (error) {
          setRefused(menuId(menu));
          open(menu);
          throw error;
        }
      }
    },
    onSuccess: () => toast(t('cms.menus.saved')),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: keys.cms.menus });
      void client.invalidateQueries({ queryKey: keys.cms.site });
      refreshSources(client);
    },
  });
  const editable = can('cms-menus:update');
  const error = refused === id ? save.error : null;

  const add = ({ href, title }: PickedLink) => {
    const row = newRow({ label: title ?? '', href });
    // One with no name of its own (an address elsewhere) is given its words now.
    setFresh(title ? null : row.id);
    setRows(
      adding?.under
        ? rows.map((r) => (r.id === adding.under ? { ...r, children: [...r.children, row] } : r))
        : [...rows, row],
    );
    setAdding(null);
  };

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save.mutate();
      }}
    >
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label={t('cms.menus.menu')}
          value={key}
          options={MENUS.map((m) => ({ value: m, label: t(`cms.menus.${m}`) }))}
          onChange={(next) => open({ key: next, locale })}
        />
        <FilterTabs
          label={t('cms.language')}
          value={locale}
          options={SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) }))}
          onChange={(next) => open({ key, locale: next })}
        />
      </div>
      <LinksOf locale={locale} targets={saved.find((m) => menuId(m) === id)?.links}>
        <Card
          className="flex flex-col gap-3 p-3 sm:p-[18px]"
          aria-label={`${t(`cms.menus.${key}`)} · ${t(`cms.locales.${locale}`)}`}
        >
          {rows.length === 0 ? (
            <EmptyState icon="menu">{t('cms.menus.empty')}</EmptyState>
          ) : (
            <SortableList
              items={rows}
              nameOf={(r) => r.label}
              align="start"
              className="flex flex-col divide-y divide-line-soft"
              onReorder={setRows}
              locked={!editable}
            >
              {(row) => {
                const i = rows.indexOf(row);
                const change = (next: MenuRow) => setRows(replaceItem(rows, i, next));
                return (
                  <div className="flex flex-col py-1.5">
                    <MenuLink
                      n={i + 1}
                      row={row}
                      path={`items.${i}`}
                      error={error}
                      editable={editable}
                      fresh={fresh === row.id}
                      onChange={change}
                      onRemove={() => setRows(removeItem(rows, i))}
                      onAddUnder={() => setAdding({ under: row.id })}
                    />
                    {row.children.length > 0 && (
                      <SortableList
                        items={row.children}
                        nameOf={(r) => r.label}
                        align="start"
                        className="ms-2 mt-1 flex flex-col border-s-2 border-line ps-1 sm:ms-4 sm:ps-3"
                        onReorder={(children) => change({ ...row, children })}
                        locked={!editable}
                      >
                        {(child) => {
                          const j = row.children.indexOf(child);
                          return (
                            <MenuLink
                              n={j + 1}
                              row={child}
                              path={`items.${i}.children.${j}`}
                              error={error}
                              editable={editable}
                              fresh={fresh === child.id}
                              onChange={(next) =>
                                change({ ...row, children: replaceItem(row.children, j, next) })
                              }
                              onRemove={() =>
                                change({ ...row, children: removeItem(row.children, j) })
                              }
                            />
                          );
                        }}
                      </SortableList>
                    )}
                  </div>
                );
              }}
            </SortableList>
          )}
          {editable && (
            <Button
              variant="secondary"
              icon="plus"
              className="self-start"
              onClick={() => setAdding({})}
            >
              {t('cms.menus.addLink')}
            </Button>
          )}
        </Card>
        <LinkDialog
          open={adding !== null}
          title={t('cms.menus.addTitle')}
          value=""
          onPick={add}
          onClose={() => setAdding(null)}
        />
      </LinksOf>
      <SaveBar
        dirty={changed.length > 0}
        busy={save.isPending}
        error={save.error}
        onUndo={() => {
          save.reset();
          setDrafts(Object.fromEntries(saved.map((m) => [menuId(m), rowsOf(m.items)])));
        }}
      />
    </form>
  );
}
