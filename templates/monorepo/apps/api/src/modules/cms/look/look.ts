import type { Prisma } from '../../../generated/prisma';
import {
  cellsOf,
  FOOTER_ITEMS,
  FOOTER_LAYOUTS,
  type FooterCellDto,
  type FooterItemKind,
  type FooterRowDto,
  type LookChoicesDto,
} from './dto/look.dto';

const item = (kind: FooterItemKind) => ({ kind, title: null, text: null, button: null });
const cell = (kind: FooterItemKind): FooterCellDto => ({ items: [item(kind)], phoneHidden: false });

/** The identity before anyone changed it: the project's colours and fonts (`@starter/tokens`). */
export const DEFAULT_LOOK: LookChoicesDto = {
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

const record = (v: unknown) =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/** A row with as many cells as its layout has: missing ones empty, more ones left out. */
export function fitRow(row: FooterRowDto): FooterRowDto {
  const count = cellsOf(row.layout);
  const cells = Array.from(
    { length: count },
    (_, i) => row.cells[i] ?? { items: [], phoneHidden: false },
  );
  return { ...row, cells };
}

/**
 * A footer saved before it had rows (its columns side by side) is one row of them: nothing a site
 * chose is lost.
 */
function rowsOf(footer: Record<string, unknown>): FooterRowDto[] {
  if (Array.isArray(footer.rows)) return (footer.rows as FooterRowDto[]).map(fitRow);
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
      })) as FooterCellDto[],
    },
  ];
}

/** Every link of the header and the footer, by its words: what of the site they lead to. */
export function lookLinks({ header, footer }: LookChoicesDto) {
  const at = (place: 'header' | 'footer', title: string, href: string) => ({ place, title, href });
  return [
    ...(header.button ? [at('header', header.button.label.ar, header.button.href)] : []),
    ...(header.notice?.href ? [at('header', header.notice.text.ar, header.notice.href)] : []),
    ...footer.rows
      .flatMap((row) => row.cells.flatMap((c) => c.items))
      .flatMap(({ button }) => (button ? [at('footer', button.label.ar, button.href)] : [])),
  ];
}

/** The identity as stored, a choice made since it was saved at its default. */
export function readLook(stored: Prisma.JsonValue | null | undefined): LookChoicesDto {
  const s = record(stored);
  const footer = record(s.footer);
  const { columns: _columns, ...rest } = footer;
  return {
    ...DEFAULT_LOOK,
    ...s,
    header: { ...DEFAULT_LOOK.header, ...record(s.header) },
    footer: { ...DEFAULT_LOOK.footer, ...rest, rows: rowsOf(footer) },
  };
}
