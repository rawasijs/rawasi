/** A part of a list: what to pass over, and how many to read. */
export interface Slice {
  skip: number;
  take: number;
}

/** A page over several lists read one after the other: what of each it shows. */
export function slicesOf(sizes: readonly number[], skip: number, take: number): Slice[] {
  let before = 0;
  return sizes.map((size) => {
    const from = Math.min(Math.max(0, skip - before), size);
    const to = Math.min(Math.max(0, skip + take - before), size);
    before += size;
    return { skip: from, take: to - from };
  });
}
