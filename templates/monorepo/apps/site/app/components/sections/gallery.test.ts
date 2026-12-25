import { expect, it } from 'vitest';
import { placesOf } from './gallery';

/** How many cells a class spans, on a phone or on a wide screen. */
const spans = (cell: string, wide: boolean) =>
  (cell.includes('col-span-2') ? 2 : 1) * (wide && cell.includes('row-span-2') ? 2 : 1);
const columnsOf = (columns: string, wide: boolean) =>
  Number(new RegExp(wide ? /(?:lg|sm):grid-cols-(\d)/ : /^grid-cols-(\d)/).exec(columns)?.[1] ?? 1);

it('leaves no row unfinished, however many pictures there are, on a phone or a wide screen', () => {
  for (let count = 1; count <= 12; count++) {
    const { columns, places } = placesOf(count);
    expect(places).toHaveLength(count);
    for (const wide of [false, true]) {
      const cells = places.reduce((sum, { cell }) => sum + spans(cell, wide), 0);
      expect(cells % columnsOf(columns, wide), `${count} pictures`).toBe(0);
    }
  }
});
