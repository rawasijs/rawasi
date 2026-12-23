import { ArabicFaker } from './faker';
import type { Several } from './random';

/** An array that can be added to, as a database takes it. */
type Open<V> = V extends readonly (infer I)[] ? I[] : V;
/** What a recipe gives, as a record. */
type Row<T> = { -readonly [K in keyof T]: Open<T[K]> };

/** The same kind of value: where a recipe gives `'draft'`, any text; where it gives none, any. */
type SameKind<V> = V extends string
  ? string & {}
  : V extends number
    ? number & {}
    : V extends boolean
      ? boolean
      : V extends null | undefined
        ? unknown
        : V extends Date
          ? Date
          : object;
/** Some of a record's fields, any of them empty. */
type Some<T> = { [K in keyof T]?: T[K] | SameKind<T[K]> | null | undefined };

/** The same for every record: `{ organizationId }`. Its fields may be ones the recipe has not. */
type Same<T, E> = E & Some<T> & { readonly [Symbol.hasInstance]?: never };
/** For each: its place in this call, from 0, and what the recipe made of it. */
type Each<T, E> = (faker: ArabicFaker, i: number, made: T) => E & Some<T>;
/** `T` with `E` laid over it. */
type Laid<T, E> = Omit<T, keyof E> & E;

type Over =
  Readonly<Record<string, unknown>> | ((faker: ArabicFaker, i: number, made: never) => object);

/** What a factory's variations share: nothing one gives is given by another. */
interface Source {
  readonly faker: ArabicFaker;
  /** How many records were made from it. */
  made: number;
}
type Make<T> = (faker: ArabicFaker, n: number, i: number) => T;

/**
 * Makes records of one kind, for a seed and for tests: what each looks like is written once, and a
 * call says only what matters there. `defineFactory` makes one.
 */
export interface Factory<T extends object> {
  /** One record: `customers.make()`, `customers.make({ name: 'نورة' })`. */
  make(): T;
  make<E extends object>(over: Each<T, E>): Laid<T, E>;
  make<E extends object>(over: Same<T, E>): Laid<T, E>;

  /**
   * `count` records, with the same laid over each (`{ organizationId }`), or something for each
   * (`(faker, i, made) => ({ position: i })`; `i` is its place in this call, from 0). A few of them
   * can be named: `const [noura, saad] = customers.many(2)`.
   */
  many<N extends number>(count: N): Several<T, N>;
  many<N extends number, E extends object>(count: N, over: Each<T, E>): Several<Laid<T, E>, N>;
  many<N extends number, E extends object>(count: N, over: Same<T, E>): Several<Laid<T, E>, N>;

  /** `many`, no two with the same `key`: `branches.distinct(8, 'name')`. */
  distinct<N extends number>(count: N, key: keyof T): Several<T, N>;
  distinct<N extends number, E extends object>(
    count: N,
    key: keyof T,
    over: Each<T, E>,
  ): Several<Laid<T, E>, N>;
  distinct<N extends number, E extends object>(
    count: N,
    key: keyof T,
    over: Same<T, E>,
  ): Several<Laid<T, E>, N>;

  /** The same factory with something laid over all it makes: `customers.with({ isActive: false })`. */
  with<E extends object>(over: Each<T, E>): Factory<Laid<T, E>>;
  with<E extends object>(over: Same<T, E>): Factory<Laid<T, E>>;

  /** The same factory from the start, with other data: `customers.seeded('test')`. */
  seeded(seed: number | string): Factory<T>;
}

function factoryOf(make: Make<object>, source: Source): Factory<object> {
  const laid = (over?: Over): Make<object> =>
    over === undefined
      ? make
      : (faker, n, i) => {
          const made = make(faker, n, i);
          return {
            ...made,
            ...(typeof over === 'function' ? over(faker, i, made as never) : over),
          };
        };
  const many = (count: number, over?: Over) =>
    source.faker.times(count, (i) => laid(over)(source.faker, ++source.made, i));
  return {
    make: (over?: Over) => many(1, over)[0]!,
    many,
    distinct(count: number, key: never, over?: Over) {
      const seen = new Set<unknown>();
      return source.faker.times(count, (i) => {
        const n = ++source.made;
        for (let tries = 0; tries < 10_000; tries++) {
          const made = laid(over)(source.faker, n, i);
          const value: unknown = made[key];
          const same = value instanceof Date ? value.getTime() : value;
          if (seen.has(same)) continue;
          seen.add(same);
          return made;
        }
        throw new RangeError(`There are not ${count} with a different ${String(key)} to give`);
      });
    },
    with: (over: Over) => factoryOf(laid(over), source),
    seeded: (seed) => factoryOf(make, { faker: new ArabicFaker(seed), made: 0 }),
  };
}

/**
 * How a record of yours is made, written once and used by the seed and by the tests:
 *
 *   export const customers = defineFactory('customers', (faker, n) => {
 *     const person = faker.person();
 *     return { number: `C-${n}`, name: person.name, phone: person.mobile, email: person.email };
 *   });
 *
 *   customers.make({ name: 'نورة' });          // one, with a name of yours
 *   customers.many(25, { organizationId });    // 25 of one organization
 *   customers.with({ isActive: false }).many(3);
 *
 * It makes records and saves none: `prisma.customer.createMany({ data: customers.many(25) })`.
 * `n` says which one it is of all the factory has made, from 1. The seed is a word or a number: the
 * same one gives the same records, in the order they are asked for.
 */
export function defineFactory<const T extends object>(
  seed: number | string,
  make: (faker: ArabicFaker, n: number) => T,
): Factory<Row<T>> {
  return factoryOf(make, { faker: new ArabicFaker(seed), made: 0 }) as Factory<Row<T>>;
}
