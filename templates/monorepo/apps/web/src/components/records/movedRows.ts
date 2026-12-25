/**
 * The rows whose place changed, each with its new number: the numbers the rows already have, in the
 * new order (made to climb where two were the same), so moving one row leaves the others alone.
 */
export function movedRows<T extends { id: string }>(
  rows: readonly T[],
  positionOf: (row: T) => number,
): { id: string; position: number }[] {
  const slots = rows.map(positionOf).sort((a, b) => a - b);
  for (let i = 1; i < slots.length; i++) slots[i] = Math.max(slots[i]!, slots[i - 1]! + 1);
  return rows.flatMap((r, i) =>
    positionOf(r) === slots[i] ? [] : [{ id: r.id, position: slots[i]! }],
  );
}
