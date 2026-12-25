import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, fitRow, lookLinks, readLook } from '../look';

describe('readLook', () => {
  it('starts from the project’s look, the footer one row of four', () => {
    expect(readLook(null)).toEqual(DEFAULT_LOOK);
    expect(DEFAULT_LOOK.footer.rows[0]!.cells.map((c) => c.items[0]!.kind)).toEqual([
      'about',
      'links',
      'contact',
      'social',
    ]);
  });

  it('reads a footer saved as columns as one row of them, names kept', () => {
    const look = readLook({
      footer: {
        ground: 'dark',
        columns: [
          { kind: 'hours', title: { ar: 'نستقبلكم' } },
          { kind: 'gone' },
          { kind: 'text', title: null, text: { ar: 'نص' } },
        ],
      },
    });
    expect(look.footer).toMatchObject({
      ground: 'dark',
      rows: [
        {
          layout: '1-1',
          cells: [
            { items: [{ kind: 'hours', title: { ar: 'نستقبلكم' } }] },
            { items: [{ kind: 'text', text: { ar: 'نص' } }] },
          ],
        },
      ],
    });
    expect(look.footer).not.toHaveProperty('columns');
  });
});

describe('lookLinks', () => {
  it('names every link of the header and the footer by its words', () => {
    const button = (ar: string, href: string) => ({ label: { ar }, href });
    const item = { kind: 'button', title: null, text: null, button: button('اطلب', '/order') };
    const look = readLook({
      header: {
        button: button('احجز', '/book'),
        notice: { text: { ar: 'عرض الشتاء' }, href: '/offers' },
      },
      footer: { rows: [{ layout: '1', cells: [{ items: [item], phoneHidden: false }] }] },
    });
    expect(lookLinks(look)).toEqual([
      { place: 'header', title: 'احجز', href: '/book' },
      { place: 'header', title: 'عرض الشتاء', href: '/offers' },
      { place: 'footer', title: 'اطلب', href: '/order' },
    ]);
    expect(lookLinks(DEFAULT_LOOK)).toEqual([]);
  });
});

describe('fitRow', () => {
  it('gives a row as many cells as its layout has', () => {
    const one = { items: [], phoneHidden: false };
    expect(
      fitRow({ layout: '1-1-1', ground: 'inherit', space: 'normal', cells: [one] }).cells,
    ).toHaveLength(3);
    expect(
      fitRow({ layout: '1', ground: 'inherit', space: 'normal', cells: [one, one] }).cells,
    ).toHaveLength(1);
  });
});
