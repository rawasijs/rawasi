import type { CmsLook, MediaRef, Site, UpdateCmsLook } from '@starter/api-types';
import { wordsOf, type Words } from '../words';

/** The identity as the form holds it: every text a text, nothing missing. */
export interface LookValues extends Omit<UpdateCmsLook, 'header' | 'footer'> {
  logo: MediaRef | null;
  darkLogo: MediaRef | null;
  icon: MediaRef | null;
  header: Omit<UpdateCmsLook['header'], 'button' | 'notice'> & {
    button: { label: Words; href: string };
    notice: { text: Words; href: string };
  };
  footer: Omit<UpdateCmsLook['footer'], 'note' | 'rows'> & {
    note: Words;
    rows: FooterRow[];
  };
}

type SavedRow = UpdateCmsLook['footer']['rows'][number];
export type ItemKind = SavedRow['cells'][number]['items'][number]['kind'];
export type Layout = SavedRow['layout'];

/** An item of the footer as the form holds it; `id` is the form's own, never saved. */
export interface FooterItem {
  id: string;
  kind: ItemKind;
  title: Words;
  text: Words;
  button: { label: Words; href: string };
}
export interface FooterCell {
  id: string;
  items: FooterItem[];
  phoneHidden: boolean;
}
export interface FooterRow extends Omit<SavedRow, 'cells'> {
  id: string;
  cells: FooterCell[];
}

let made = 0;
/** A key the form tells parts apart by while they move. */
export const formKey = (what: string) => `${what}-${++made}`;

export const newItem = (kind: ItemKind): FooterItem => ({
  id: formKey('item'),
  kind,
  title: { ar: '', en: '' },
  text: { ar: '', en: '' },
  button: { label: { ar: '', en: '' }, href: '' },
});
export const newCell = (items: FooterItem[] = []): FooterCell => ({
  id: formKey('cell'),
  items,
  phoneHidden: false,
});

/** How many cells a layout has. */
export const cellsOf = (layout: Layout) => layout.split('-').length;

/**
 * The row split another way: cells added empty, or, with fewer, the items of the ones gone moved
 * into the last one left. Nothing written is lost.
 */
export function relayout(row: FooterRow, layout: Layout): FooterRow {
  const count = cellsOf(layout);
  const kept = row.cells.slice(0, count);
  const gone = row.cells.slice(count).flatMap((c) => c.items);
  while (kept.length < count) kept.push(newCell());
  if (gone.length > 0) {
    const last = kept[count - 1]!;
    kept[count - 1] = { ...last, items: [...last.items, ...gone] };
  }
  return { ...row, layout, cells: kept };
}

const spoken = (v: Words) => (v.ar.trim() ? { ar: v.ar.trim(), en: v.en.trim() || null } : null);
const inLocale = (v: Words, locale: 'ar' | 'en') => (locale === 'en' && v.en.trim()) || v.ar.trim();

/** The identity as the form holds it: without where its links lead (`links`), which is only told. */
export const valuesOf = ({ links: _links, ...l }: CmsLook): LookValues => ({
  ...l,
  header: {
    ...l.header,
    button: { label: wordsOf(l.header.button?.label), href: l.header.button?.href ?? '' },
    notice: { text: wordsOf(l.header.notice?.text), href: l.header.notice?.href ?? '' },
  },
  footer: {
    ...l.footer,
    note: wordsOf(l.footer.note),
    rows: l.footer.rows.map((row) => ({
      ...row,
      id: formKey('row'),
      cells: row.cells.map((cell) => ({
        id: formKey('cell'),
        phoneHidden: cell.phoneHidden,
        items: cell.items.map((it) => ({
          id: formKey('item'),
          kind: it.kind,
          title: wordsOf(it.title),
          text: wordsOf(it.text),
          button: { label: wordsOf(it.button?.label), href: it.button?.href ?? '' },
        })),
      })),
    })),
  },
});

/** What the API takes: a button without words or a place to go is none. */
export function bodyOf(v: LookValues): UpdateCmsLook {
  const { logo, darkLogo, icon, header, footer, ...choices } = v;
  const label = spoken(header.button.label);
  const text = spoken(header.notice.text);
  const href = header.button.href.trim();
  return {
    ...choices,
    logoId: logo?.id ?? null,
    darkLogoId: darkLogo?.id ?? null,
    iconId: icon?.id ?? null,
    header: {
      ...header,
      button: label && href ? { label, href } : null,
      notice: text ? { text, href: header.notice.href.trim() || null } : null,
    },
    footer: {
      ...footer,
      note: spoken(footer.note),
      rows: footer.rows.map(({ id: _id, cells, ...row }) => ({
        ...row,
        cells: cells.map((cell) => ({
          phoneHidden: cell.phoneHidden,
          items: cell.items.map((it) => {
            const label = spoken(it.button.label);
            const href = it.button.href.trim();
            return {
              kind: it.kind,
              title: spoken(it.title),
              text: it.kind === 'text' ? spoken(it.text) : null,
              button: it.kind === 'button' && label && href ? { label, href } : null,
            };
          }),
        })),
      })),
    },
  };
}

/** The same in one language, as the site is given it: what the preview wears before a save. */
export function siteOf(v: LookValues, locale: 'ar' | 'en'): Pick<Site, 'logo' | 'look'> {
  const { logo, darkLogo, icon, header, footer } = v;
  const label = inLocale(header.button.label, locale);
  const href = header.button.href.trim();
  const text = inLocale(header.notice.text, locale);
  return {
    logo,
    look: {
      brand: v.brand,
      accent: v.accent,
      adminBrand: v.adminBrand,
      displayFont: v.displayFont,
      textFont: v.textFont,
      corners: v.corners,
      darkLogo,
      icon,
      header: {
        ...header,
        button: label && href ? { label, href } : null,
        notice: text ? { text, href: header.notice.href.trim() || null } : null,
      },
      footer: {
        ...footer,
        note: inLocale(footer.note, locale) || null,
        rows: footer.rows.map(({ id: _id, cells, ...row }) => ({
          ...row,
          cells: cells.map((cell) => ({
            phoneHidden: cell.phoneHidden,
            items: cell.items.map((it) => {
              const label = inLocale(it.button.label, locale);
              const href = it.button.href.trim();
              return {
                kind: it.kind,
                title: inLocale(it.title, locale) || null,
                text: it.kind === 'text' ? inLocale(it.text, locale) || null : null,
                button: it.kind === 'button' && label && href ? { label, href } : null,
              };
            }),
          })),
        })),
      },
    },
  };
}
