/**
 * How many of a row's items fit in `room` (pixels), each as wide as `widths` says with `gap`
 * between them; when not all do, room is kept for the «more» button (`more` wide) after them.
 */
export function fitting(
  widths: readonly number[],
  room: number,
  gap: number,
  more: number,
): number {
  const total = (n: number) =>
    widths.slice(0, n).reduce((a, w) => a + w, 0) + Math.max(0, n - 1) * gap;
  if (total(widths.length) <= room) return widths.length;
  let n = widths.length - 1;
  while (n > 0 && total(n) + gap + more > room) n--;
  return n;
}
