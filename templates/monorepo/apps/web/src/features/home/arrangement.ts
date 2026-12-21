/** One of the home page's cards as the person left it. */
export interface Placed {
  id: string;
  hidden: boolean;
}

/**
 * The cards in the person's order, hidden ones marked: what they kept (`saved`), then any card the
 * app has gained since, in its own place. One they cannot see, or the app no longer has, is left
 * out.
 */
export function arrange(ids: readonly string[], saved: readonly Placed[]): Placed[] {
  const kept = saved.filter((p) => ids.includes(p.id));
  const out = [...kept];
  ids.forEach((id, i) => {
    if (kept.some((p) => p.id === id)) return;
    // After the card that comes before it in the app's own order.
    const before = ids.slice(0, i).reverse();
    const after = out.findIndex((p) => p.id === before.find((b) => out.some((o) => o.id === b)));
    out.splice(after + 1, 0, { id, hidden: false });
  });
  return out;
}
