import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { CmsEntryOption, MenuItem } from '@starter/api-types';
import { SITE_LOCALES } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, IconButton } from '@/components/Button';
import { Combobox } from '@/components/Combobox';
import { Field, Input } from '@/components/Field';
import { FilterTabs } from '@/components/Filters';
import { Card, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { IconPicker } from '../components/IconPicker';
import { iconOf } from '../components/iconOf';
import { moveItem, removeItem, replaceItem } from '../editing';
import { partError } from '../partError';

const MENUS = ['header', 'footer'] as const;
type MenuKey = (typeof MENUS)[number];
type Locale = (typeof SITE_LOCALES)[number];

/** The site's header and footer menus in each language: links and links under them, in order. */
export function CmsMenusPage() {
  const { t } = useTranslation();
  const [key, setKey] = useState<MenuKey>('header');
  const [locale, setLocale] = useState<Locale>('ar');
  const q = useQuery({ queryKey: keys.cms.menus, queryFn: api.cms.menus.list });
  const saved = q.data?.find((m) => m.key === key && m.locale === locale);

  return (
    <>
      <PageHeader title={t('cms.menus.title')} subtitle={t('cms.menus.subtitle')} />
      <div className="flex flex-wrap items-center gap-3">
        <FilterTabs
          label={t('cms.menus.menu')}
          value={key}
          options={MENUS.map((m) => ({ value: m, label: t(`cms.menus.${m}`) }))}
          onChange={setKey}
        />
        <FilterTabs
          label={t('cms.language')}
          value={locale}
          options={SITE_LOCALES.map((l) => ({ value: l, label: t(`cms.locales.${l}`) }))}
          onChange={setLocale}
        />
      </div>
      <Card
        className="flex flex-col gap-3 p-[18px]"
        aria-label={`${t(`cms.menus.${key}`)} · ${t(`cms.locales.${locale}`)}`}
      >
        {q.isPending ? (
          <Skeleton rows={3} />
        ) : q.isError ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <MenuEditor
            key={`${key}/${locale}/${saved?.updatedAt ?? ''}`}
            menuKey={key}
            locale={locale}
            initial={saved?.items ?? []}
          />
        )}
      </Card>
    </>
  );
}

/** One menu's links, from what was saved; saving reads it again. */
function MenuEditor({
  menuKey,
  locale,
  initial,
}: {
  menuKey: MenuKey;
  locale: Locale;
  initial: MenuItem[];
}) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const [items, setItems] = useState<MenuItem[]>(initial);
  const save = useMutation({
    mutationFn: () => api.cms.menus.save(menuKey, locale, items),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.cms.menus });
      toast(t('cms.menus.saved'));
    },
  });
  const editable = can('cms-menus:update');

  return (
    <form
      noValidate
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (editable) save.mutate();
      }}
    >
      {items.length === 0 && <p className="text-muted">{t('cms.menus.empty')}</p>}
      <ol className="flex flex-col gap-2.5">
        {items.map((item, i) => (
          <li key={i} className="flex flex-col gap-2">
            <ItemRow
              n={i + 1}
              item={item}
              path={`items.${i}`}
              error={save.error}
              editable={editable}
              first={i === 0}
              last={i === items.length - 1}
              onChange={(it) => setItems(replaceItem(items, i, it))}
              onMove={(by) => setItems(moveItem(items, i, by))}
              onRemove={() => setItems(removeItem(items, i))}
              onAddChild={() =>
                setItems(
                  replaceItem(items, i, {
                    ...item,
                    children: [...(item.children ?? []), { label: '', href: '/' }],
                  }),
                )
              }
            />
            {item.children && item.children.length > 0 && (
              <ol className="flex flex-col gap-2 border-s-2 border-line ps-5">
                {item.children.map((child, j) => {
                  const children = item.children ?? [];
                  const setChildren = (next: MenuItem[]) =>
                    setItems(
                      replaceItem(items, i, { ...item, children: next.length ? next : undefined }),
                    );
                  return (
                    <li key={j}>
                      <ItemRow
                        n={j + 1}
                        item={child}
                        path={`items.${i}.children.${j}`}
                        error={save.error}
                        editable={editable}
                        first={j === 0}
                        last={j === children.length - 1}
                        onChange={(it) => setChildren(replaceItem(children, j, it))}
                        onMove={(by) => setChildren(moveItem(children, j, by))}
                        onRemove={() => setChildren(removeItem(children, j))}
                      />
                    </li>
                  );
                })}
              </ol>
            )}
          </li>
        ))}
      </ol>
      {editable && (
        <div className="flex flex-wrap items-end gap-3 border-t border-line-soft pt-3">
          <Button
            variant="secondary"
            icon="plus"
            onClick={() => setItems([...items, { label: '', href: '/' }])}
          >
            {t('cms.menus.addLink')}
          </Button>
          <div className="min-w-[240px] flex-1">
            <Combobox<CmsEntryOption>
              label={t('cms.menus.addPage')}
              value={null}
              placeholder={t('cms.menus.pagePlaceholder')}
              searchPlaceholder={t('cms.menus.pageSearch')}
              onChange={(p) => setItems([...items, { label: p.title, href: p.path }])}
              fetchPage={(p) =>
                api.cms.pages.lookup({ ...p, locale, includeIds: p.includeIds?.join(',') })
              }
              getId={(p) => p.id}
              render={(p) => ({ primary: p.title, secondary: decodeURIComponent(p.path) })}
            />
          </div>
        </div>
      )}
      <FormError error={save.error} />
      {editable && (
        <Button type="submit" busy={save.isPending} className="self-start">
          {t('cms.menus.save')}
        </Button>
      )}
    </form>
  );
}

function ItemRow({
  n,
  item,
  path,
  error,
  editable,
  first,
  last,
  onChange,
  onMove,
  onRemove,
  onAddChild,
}: {
  n: number;
  item: MenuItem;
  path: string;
  error: unknown;
  editable: boolean;
  first: boolean;
  last: boolean;
  onChange: (item: MenuItem) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onAddChild?: () => void;
}) {
  const { t } = useTranslation();
  const [choosing, setChoosing] = useState(false);
  return (
    <div
      role="group"
      aria-label={t('cms.menus.item', { n })}
      className="flex flex-wrap items-end gap-2 rounded-xl bg-sunken p-2.5"
    >
      <Field
        label={t('cms.menus.label')}
        error={partError(error, `${path}.label`)}
        className="flex-[1_1_160px]"
      >
        {(p) => (
          <Input
            {...p}
            value={item.label}
            readOnly={!editable}
            onChange={(e) => onChange({ ...item, label: e.target.value })}
          />
        )}
      </Field>
      <Field
        label={t('cms.menus.href')}
        error={partError(error, `${path}.href`)}
        className="flex-[1_1_200px]"
      >
        {(p) => (
          <Input
            {...p}
            dir="ltr"
            className="text-end"
            value={item.href}
            readOnly={!editable}
            onChange={(e) => onChange({ ...item, href: e.target.value })}
          />
        )}
      </Field>
      {editable && (
        <span className="flex gap-1">
          <IconButton
            icon={item.icon ? iconOf(item.icon) : 'palette'}
            label={t('cms.menus.icon', { n })}
            aria-expanded={choosing}
            onClick={() => setChoosing(!choosing)}
          />
          {onAddChild && (
            <IconButton icon="plus" label={t('cms.menus.addChild')} onClick={onAddChild} />
          )}
          <IconButton
            icon="up"
            label={t('cms.menus.moveUp', { n })}
            disabled={first}
            onClick={() => onMove(-1)}
            className="disabled:opacity-40"
          />
          <IconButton
            icon="down"
            label={t('cms.menus.moveDown', { n })}
            disabled={last}
            onClick={() => onMove(1)}
            className="disabled:opacity-40"
          />
          <IconButton
            icon="trash"
            tone="danger"
            label={t('cms.menus.remove', { n })}
            onClick={onRemove}
          />
        </span>
      )}
      {choosing && (
        <div className="w-full">
          <IconPicker
            label={t('cms.menus.iconLabel')}
            value={item.icon ?? ''}
            onChange={(icon) => onChange({ ...item, icon: icon || undefined })}
          />
        </div>
      )}
    </div>
  );
}
