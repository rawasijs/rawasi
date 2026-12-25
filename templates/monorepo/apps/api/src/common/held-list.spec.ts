import { describe, expect, it } from 'vitest';
import { pageOfHeld } from './held-list';

const CITIES = ['الرياض', 'جدة', 'أبها', 'الدمام', 'الخبر'].map((label, i) => ({
  id: `c${i + 1}`,
  label,
}));
const read = { id: (c: { id: string }) => c.id, words: (c: { label: string }) => c.label };
const page = (q: { page?: number; limit?: number; search?: string; includeIds?: string[] }) =>
  pageOfHeld(CITIES, { page: 1, limit: 2, ...q }, read);

describe('a page of a list held whole', () => {
  it('is cut as the database would cut it, with how many there are', () => {
    expect(page({}).data.map((c) => c.label)).toEqual(['الرياض', 'جدة']);
    expect(page({ page: 3 }).data.map((c) => c.label)).toEqual(['الخبر']);
    expect(page({ page: 3 }).meta).toEqual({ total: 5, page: 3, limit: 2, totalPages: 3 });
    expect(page({ page: 9 }).data).toEqual([]);
  });

  it('is searched as the database searches: «ابها» finds «أبها»', () => {
    expect(page({ search: 'ابها' }).data.map((c) => c.id)).toEqual(['c3']);
    expect(page({ search: 'لا مدينة' }).meta.total).toBe(0);
  });

  it('puts what is chosen already first, once, on the first page', () => {
    expect(page({ includeIds: ['c5', 'c1'] }).data.map((c) => c.id)).toEqual(['c1', 'c5', 'c2']);
    expect(page({ page: 2, includeIds: ['c5'] }).data.map((c) => c.id)).toEqual(['c3', 'c4']);
  });
});
