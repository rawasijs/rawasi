import type { Block } from '@starter/api-types';
import type { StudioPlace } from '@starter/shared';

/** A page's body while it is built: its parts, and a key for each that stays with it when it moves. */
export interface Body {
  blocks: Block[];
  keys: string[];
}

let made = 0;
export const newKey = () => `part-${++made}`;

export const bodyFrom = (blocks: readonly Block[]): Body => ({
  blocks: [...blocks],
  keys: blocks.map(newKey),
});

/** The list with `item` before the one at `at`. */
const put = <T>(list: readonly T[], at: number, item: T): T[] => [
  ...list.slice(0, at),
  item,
  ...list.slice(at),
];
const take = <T>(list: readonly T[], at: number): T[] => list.filter((_, i) => i !== at);

export const insertPart = (b: Body, at: number, block: Block): Body => ({
  blocks: put(b.blocks, at, block),
  keys: put(b.keys, at, newKey()),
});
export const removePart = (b: Body, at: number): Body => ({
  blocks: take(b.blocks, at),
  keys: take(b.keys, at),
});
/** The same parts in the order of `keys` (the list after a drag). */
export const orderParts = (b: Body, keys: readonly string[]): Body => ({
  keys: [...keys],
  blocks: keys.map((k) => b.blocks[b.keys.indexOf(k)]!),
});
export const duplicatePart = (b: Body, at: number): Body =>
  insertPart(b, at + 1, structuredClone(b.blocks[at]!));
export const changePart = (b: Body, at: number, block: Block): Body => ({
  ...b,
  blocks: b.blocks.map((x, i) => (i === at ? block : x)),
});

const UNSAFE = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * A copy of `value` with the text at `path` replaced; unchanged when the path leads nowhere. With
 * `make`, what is missing on the way is made (a phone's version holds only what differs).
 */
function setIn(value: unknown, path: readonly string[], text: string, make = false): unknown {
  const [name, ...rest] = path;
  if (name === undefined) return text;
  if (UNSAFE.has(name)) return value;
  const index = /^\d+$/.test(name) ? Number(name) : null;
  if ((value === undefined || value === null) && make) value = index === null ? {} : [];
  if (typeof value !== 'object' || value === null) return value;
  if (Array.isArray(value)) {
    if (index === null || index > 99 || (!make && index >= value.length)) return value;
    const list = [...(value as unknown[])];
    while (list.length <= index) list.push({});
    list[index] = setIn(list[index], rest, text, make);
    return list;
  }
  if (!make && !Object.hasOwn(value, name)) return value;
  const own = Object.hasOwn(value, name) ? (value as Record<string, unknown>)[name] : undefined;
  return { ...value, [name]: setIn(own, rest, text, make) };
}

/** A text typed over on the page itself, at its path in the body (`3.data.items.0.title`). */
export const setText = (b: Body, path: string, text: string): Body => {
  const [at, layer, ...rest] = path.split('.');
  const index = Number(at);
  const block = b.blocks[index];
  if (!block || !Number.isInteger(index) || (layer !== 'data' && layer !== 'phone')) return b;
  if (block.type !== 'section')
    return { ...b, blocks: setIn(b.blocks, path.split('.'), text) as Block[] };
  const next = setIn(block, [layer, ...rest], text, layer === 'phone') as Block;
  return { ...b, blocks: b.blocks.map((x, i) => (i === index ? next : x)) };
};

/** Before which part something dropped at `y` lands: the first whose middle is below it. */
export function landingOf(places: readonly StudioPlace[], y: number, count: number): number {
  const next = places.find((p) => y < (p.top + p.bottom) / 2);
  return next ? next.index : count;
}
