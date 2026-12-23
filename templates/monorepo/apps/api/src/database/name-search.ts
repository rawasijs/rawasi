import { soundTerms } from '@rawasi/arabic';
import { searchKey } from '@rawasi/shared';

/**
 * What a search box finds in a model that keeps a name (its `searchText` and `soundText`): the text
 * however it is spelled, and the name however it is written, in Arabic or in English («خالد»,
 * "Khalid", "Khaled"). Spread in the `OR` of a `where`, beside what else is looked in:
 * `OR: [...nameSearch(search), { number: { contains: search } }]`.
 */
export const nameSearch = (search: string) => [
  { searchText: { contains: searchKey(search) } },
  // Each word typed, by any of the ways it can be read.
  {
    AND: soundTerms(search).map((keys) => ({
      OR: keys.map((key) => ({ soundText: { contains: key } })),
    })),
  },
];
