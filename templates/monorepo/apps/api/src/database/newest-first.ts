/** Where a page of rows starts: after the last one read (`{}` for the first page). */
export type RowsAfter = { createdAt?: Date | { lt: Date }; id?: { lt: string } };

const PAGE = 1000;

/**
 * Every row of a list, newest first, read a page at a time: an export of any length, in no more
 * memory than one page. `page(after, take)` reads up to `take` rows matching `after`, ordered
 * `[{ createdAt: 'desc' }, { id: 'desc' }]`. Each page starts where the last ended (never an
 * offset), so the millionth row is as quick as the first, and one added meanwhile moves nothing.
 */
export async function* newestFirst<Row extends { id: string; createdAt: Date }>(
  page: (after: RowsAfter, take: number) => Promise<Row[]>,
): AsyncGenerator<Row> {
  let rows = await page({}, PAGE);
  for (;;) {
    yield* rows;
    const last = rows.at(-1);
    if (!last || rows.length < PAGE) return;
    // The rest of the same moment first (records made together), then what is older.
    rows = await page({ createdAt: last.createdAt, id: { lt: last.id } }, PAGE);
    if (rows.length < PAGE)
      rows = [...rows, ...(await page({ createdAt: { lt: last.createdAt } }, PAGE - rows.length))];
  }
}
