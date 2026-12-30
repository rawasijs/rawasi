import type { Prisma } from '../../../generated/prisma';
import { recordOf } from '../common/content';
import {
  cellsOf,
  FOOTER_ITEMS,
  FOOTER_LAYOUTS,
  type FooterCellDto,
  type FooterItemDto,
  type FooterItemKind,
  type FooterMapDto,
  type FooterRowDto,
  type LookChoicesDto,
  type LookFooterDto,
} from './dto/look.dto';

/** An item as it is kept: everything said, and the map its link was found to be. */
export type KeptItem = Required<Omit<FooterItemDto, 'map'>> & {
  map: (FooterMapDto & { embed: string | null }) | null;
};
export type KeptCell = Omit<FooterCellDto, 'items'> & { items: KeptItem[] };
export type KeptRow = Omit<FooterRowDto, 'cells'> & { cells: KeptCell[] };
/** The identity as it is kept, beside its pictures. */
export type KeptLook = Omit<LookChoicesDto, 'footer'> & {
  footer: Omit<LookFooterDto, 'rows'> & { rows: KeptRow[] };
};

const item = (kind: FooterItemKind): KeptItem => ({
  kind,
  title: null,
  text: null,
  button: null,
  map: null,
  images: [],
  size: 'medium',
  licences: [],
});
const cell = (kind: FooterItemKind): KeptCell => ({ items: [item(kind)], phoneHidden: false });

/** The identity before anyone changed it: the project's colours and fonts (`@starter/tokens`). */
export const DEFAULT_LOOK: KeptLook = {
  brand: null,
  accent: null,
  adminBrand: null,
  displayFont: 'Readex Pro',
  textFont: 'IBM Plex Sans Arabic',
  corners: 'soft',
  header: {
    ground: 'light',
    layout: 'start',
    logoSize: 'medium',
    menuSpace: 'normal',
    menuSize: 'normal',
    menuAlign: 'end',
    sticky: true,
    overFilm: true,
    search: true,
    language: true,
    button: null,
    notice: null,
  },
  footer: {
    ground: 'light',
    rss: true,
    note: null,
    legalLinks: false,
    rows: [
      {
        layout: '1-1-1-1',
        ground: 'inherit',
        space: 'normal',
        cells: [cell('about'), cell('links'), cell('contact'), cell('social')],
      },
    ],
  },
};

/** A row with as many cells as its layout has: missing ones empty, more ones left out. */
export function fitRow(row: KeptRow): KeptRow {
  const count = cellsOf(row.layout);
  const cells = Array.from(
    { length: count },
    (_, i) => row.cells[i] ?? { items: [], phoneHidden: false },
  );
  return { ...row, cells };
}

/** A row as stored, what its items were not asked when it was saved at its usual. */
const wholeRow = (row: KeptRow): KeptRow =>
  fitRow({
    ...row,
    cells: row.cells.map((c) => ({
      ...c,
      items: c.items.map((it) => ({ ...item(it.kind), ...it })),
    })),
  });

/**
 * A footer saved before it had rows (its columns side by side) is one row of them: nothing a site
 * chose is lost.
 */
function rowsOf(footer: Record<string, unknown>): KeptRow[] {
  if (Array.isArray(footer.rows)) return (footer.rows as KeptRow[]).map(wholeRow);
  if (!Array.isArray(footer.columns)) return DEFAULT_LOOK.footer.rows;
  const columns = (footer.columns as { kind?: unknown; title?: unknown; text?: unknown }[])
    .filter((c) => FOOTER_ITEMS.includes(c.kind as FooterItemKind))
    .slice(0, 5);
  if (columns.length === 0) return [];
  const layout = FOOTER_LAYOUTS[columns.length - 1]!;
  return [
    {
      layout,
      ground: 'inherit',
      space: 'normal',
      cells: columns.map((c) => ({
        items: [
          { ...item(c.kind as FooterItemKind), title: c.title ?? null, text: c.text ?? null },
        ],
        phoneHidden: false,
      })) as KeptCell[],
    },
  ];
}

/** The identity as stored, a choice made since it was saved at its default. */
export function readLook(stored: Prisma.JsonValue | null | undefined): KeptLook {
  const s = recordOf(stored);
  const footer = recordOf(s.footer);
  const { columns: _columns, ...rest } = footer;
  return {
    ...DEFAULT_LOOK,
    ...s,
    header: { ...DEFAULT_LOOK.header, ...recordOf(s.header) },
    footer: { ...DEFAULT_LOOK.footer, ...rest, rows: rowsOf(footer) },
  };
}

/** Every link of the header and the footer, by its words: what of the site they lead to. */
export function lookLinks({ header, footer }: Pick<KeptLook, 'header' | 'footer'>) {
  const at = (place: 'header' | 'footer', title: string, href: string) => ({ place, title, href });
  return [
    ...(header.button ? [at('header', header.button.label.ar, header.button.href)] : []),
    ...(header.notice?.href ? [at('header', header.notice.text.ar, header.notice.href)] : []),
    ...footer.rows
      .flatMap((row) => row.cells.flatMap((c) => c.items))
      .flatMap(({ button, images, licences }) => [
        ...(button ? [at('footer', button.label.ar, button.href)] : []),
        ...images.flatMap((x) => (x.href ? [at('footer', x.alt?.ar ?? '', x.href)] : [])),
        ...licences.flatMap((x) => (x.href ? [at('footer', x.name.ar, x.href)] : [])),
      ]),
  ];
}

/** The library's files the footer shows: its pictures, and its licences' marks. */
export const footerMediaIds = (rows: readonly KeptRow[]): string[] => [
  ...new Set(
    rows
      .flatMap((row) => row.cells.flatMap((c) => c.items))
      .flatMap((it) => [...it.images, ...it.licences])
      .flatMap((x) => (x.mediaId ? [x.mediaId] : [])),
  ),
];
