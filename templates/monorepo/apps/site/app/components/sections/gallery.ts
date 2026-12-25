/** Where a picture stands in the grid, and its shape there. */
interface Place {
  cell: string;
  picture: string;
}

const ONE: Place = { cell: '', picture: 'aspect-[4/3]' };
/** Alone in its row on a phone; beside others on a wide screen, as tall as they are. */
const WIDE: Place = {
  cell: 'col-span-2',
  picture: 'aspect-[16/9] lg:aspect-auto lg:min-h-0 lg:grow lg:basis-0',
};
const LARGE: Place = { cell: 'col-span-2 lg:row-span-2', picture: WIDE.picture };

/**
 * How many pictures stand side by side, and which are larger, so that every row is full whatever
 * their number: four a row (two on phones), with one of four cells, or one or two of two cells,
 * taking the place of those that would be missing.
 */
export function placesOf(count: number): { columns: string; places: Place[] } {
  if (count === 1)
    return { columns: 'grid-cols-1', places: [{ cell: '', picture: 'aspect-[16/9]' }] };
  if (count === 2) return { columns: 'sm:grid-cols-2', places: [ONE, ONE] };
  const places = Array.from({ length: count }, () => ONE);
  if (count === 3) return { columns: 'grid-cols-2 lg:grid-cols-3', places: [LARGE, ONE, ONE] };
  const over = count % 4;
  if (over === 1) places[0] = LARGE;
  if (over === 2 || over === 3) places[0] = WIDE;
  if (over === 2) places[count - 1] = WIDE;
  return { columns: 'grid-cols-2 lg:grid-cols-4', places };
}
