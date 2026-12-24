import type { CmsMenu, MenuItem } from '@starter/api-types';

/** A menu's link while it is changed: it keeps its key when it is moved. */
export interface MenuRow {
  id: string;
  label: string;
  href: string;
  icon?: string;
  children: MenuRow[];
}

let made = 0;
export const newRow = (link: { label: string; href: string }): MenuRow => ({
  id: `link-${++made}`,
  children: [],
  ...link,
});

export const rowsOf = (items: readonly MenuItem[]): MenuRow[] =>
  items.map(({ children, ...item }) => ({ ...newRow(item), children: rowsOf(children ?? []) }));

/** The links as they are saved. */
export const itemsOf = (rows: readonly MenuRow[]): MenuItem[] =>
  rows.map(({ id: _id, children, icon, ...link }) => ({
    ...link,
    ...(icon && { icon }),
    ...(children.length > 0 && { children: itemsOf(children) }),
  }));

/** A menu in a language: each has its own links. */
export const menuId = ({ key, locale }: Pick<CmsMenu, 'key' | 'locale'>) => `${key}/${locale}`;
