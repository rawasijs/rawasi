import { soundKey } from '@rawasi/arabic';
import { searchKey } from '@rawasi/shared';
import { describe, expect, it } from 'vitest';
import { nameSearch } from '../name-search';

/** Whether a search finds a record of this name, as Prisma reads the filter. */
const finds = (name: string, search: string) =>
  nameSearch(search).some((where) =>
    where.AND
      ? where.AND.every(({ OR }) =>
          OR.some(({ soundText }) => soundKey(name).includes(soundText.contains)),
        )
      : searchKey(name).includes(where.searchText.contains),
  );

describe('nameSearch', () => {
  it('finds a name however it is spelled, and written in the other language', () => {
    for (const typed of ['احمد', 'العتيبى', 'حمد', 'Ahmed', 'ahmad alotaibi', 'otaibi'])
      expect(finds('أحمد العُتَيْبي', typed), typed).toBe(true);
    for (const typed of ['Mohamed', 'QAHTANI', 'محمد القحطاني', 'مُحَمَّد'])
      expect(finds('Mohammed Al-Qahtani', typed), typed).toBe(true);
  });

  it('asks for every word typed', () => {
    expect(finds('أحمد العتيبي', 'Ahmed Alharbi')).toBe(false);
    expect(finds('Mohammed Al-Qahtani', 'محمد العتيبي')).toBe(false);
  });

  it('is everyone while nothing is typed, and nobody for what is in no name', () => {
    for (const nothing of ['', '  ', '-', '%']) expect(finds('سارة', nothing), nothing).toBe(true);
    for (const typed of ['😀', 'Иван']) expect(finds('سارة', typed), typed).toBe(false);
    // Prisma reads an empty OR inside an AND as every record: there is never one.
    for (const typed of ['😀', 'Иван', 'م', 'م م', 'x'])
      for (const { AND } of nameSearch(typed))
        for (const { OR } of AND ?? []) expect(OR, typed).not.toHaveLength(0);
  });
});
