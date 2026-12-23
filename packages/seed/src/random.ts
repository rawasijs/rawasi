/** A word as a number (FNV-1a). */
function numberOf(word: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < word.length; i++) hash = Math.imul(hash ^ word.charCodeAt(i), 0x01000193);
  return hash;
}

/** What is written as it is: picked from a list, each keeps its own type (`'draft' | 'paid'`). */
type Plain = string | number | boolean | null;

/**
 * `N` of them, each there when the count is written in the code and small:
 * `const [sender, receiver] = fake.times(2, () => fake.person())`.
 */
export type Several<T, N extends number> = N extends 1
  ? [T]
  : N extends 2
    ? [T, T]
    : N extends 3
      ? [T, T, T]
      : N extends 4
        ? [T, T, T, T]
        : N extends 5
          ? [T, T, T, T, T]
          : N extends 6
            ? [T, T, T, T, T, T]
            : T[];

/**
 * Numbers that look random and come out the same for the same seed (mulberry32), so what is made
 * from them is the same on every run and every computer. For made-up data only: anyone can guess
 * the next one, so never a secret, a code or a token.
 *
 * The seed is a whole number or a word: a table filled from its own name (`'customers'`) keeps its
 * rows whatever else is filled before it.
 */
export class SeededRandom {
  private state: number;

  constructor(seed: number | string = 1) {
    const start = typeof seed === 'string' ? numberOf(seed) : seed;
    if (!Number.isSafeInteger(start)) throw new RangeError('The seed must be a whole number');
    this.state = start >>> 0;
  }

  /** From 0 up to, never at, 1. */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  }

  /** A whole number from `min` to `max`, either included. */
  int(min: number, max: number): number {
    if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || max < min)
      throw new RangeError(`No whole number from ${min} to ${max}`);
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** A number from `min` to `max` with a fraction, of two digits unless told: `decimal(3, 5, 1)`. */
  decimal(min: number, max: number, digits = 2): number {
    const whole = 10 ** digits;
    return this.int(Math.round(min * whole), Math.round(max * whole)) / whole;
  }

  /** `count` digits as text, zeros at the start kept: `digits(4)` → `0412`. */
  digits(count: number): string {
    let text = '';
    for (let i = 0; i < count; i++) text += this.int(0, 9);
    return text;
  }

  /** True `chance` of the time (0 to 1). */
  boolean(chance = 0.5): boolean {
    return this.next() < chance;
  }

  /** One of `list`. */
  pick<T extends Plain>(list: readonly T[]): T;
  pick<T>(list: readonly T[]): T;
  pick<T>(list: readonly T[]): T {
    if (list.length === 0) throw new RangeError('Nothing to pick from');
    return list[this.int(0, list.length - 1)]!;
  }

  /**
   * One of the values, the heavier the more often: with `[['paid', 6], ['draft', 3]]`, two in three
   * are paid.
   */
  weighted<T extends Plain>(choices: readonly (readonly [value: T, weight: number])[]): T;
  weighted<T>(choices: readonly (readonly [value: T, weight: number])[]): T;
  weighted<T>(choices: readonly (readonly [value: T, weight: number])[]): T {
    const likely = choices.filter(([, weight]) => weight > 0);
    let left = this.next() * likely.reduce((sum, [, weight]) => sum + weight, 0);
    for (const [value, weight] of likely) {
      left -= weight;
      if (left < 0) return value;
    }
    if (likely.length === 0) throw new RangeError('Nothing to pick from');
    return likely.at(-1)![0];
  }

  /** `count` of `list`, none twice (all of it, shuffled, when it has fewer). */
  sample<T extends Plain>(list: readonly T[], count: number): T[];
  sample<T>(list: readonly T[], count: number): T[];
  sample<T>(list: readonly T[], count: number): T[] {
    const rest = [...list];
    const taken: T[] = [];
    while (taken.length < count && rest.length > 0)
      taken.push(rest.splice(this.int(0, rest.length - 1), 1)[0]!);
    return taken;
  }

  /** All of `list` in another order; the list stays as it was. */
  shuffle<T extends Plain>(list: readonly T[]): T[];
  shuffle<T>(list: readonly T[]): T[];
  shuffle<T>(list: readonly T[]): T[] {
    return this.sample(list, list.length);
  }
}
