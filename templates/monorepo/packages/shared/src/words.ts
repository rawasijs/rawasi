/**
 * The words the site says by itself (`SITE_STRINGS`), and those the staff put in place of some of
 * them (`/cms/words`): each known by its place in the tree (`blog.readMore`). A word may put
 * something in as it is shown, written `{{name}}`: one that lost it, or names what nobody fills,
 * is not used.
 */

/** Words in a tree of sections. */
export interface WordTree {
  readonly [name: string]: string | WordTree;
}

/** Every word of a tree with its key, in its order. */
export const wordsIn = (tree: WordTree, under = ''): { key: string; text: string }[] =>
  Object.entries(tree).flatMap(([name, value]) =>
    typeof value === 'string'
      ? [{ key: under + name, text: value }]
      : wordsIn(value, `${under}${name}.`),
  );

/** What a word puts in as it is shown: `name` of `{{name}}`, each once. */
export const partsOf = (text: string): string[] => [
  ...new Set([...text.matchAll(/\{\{\s*(\w+)\s*\}\}/g)].map((m) => m[1]!)),
];

/** A counted word (`minutes_two`) may say its number in words. */
const isCounted = (key: string) => /_(zero|one|two|few|many|other)$/.test(key);

/** The parts a word written in place of another lost, and those nobody would fill. */
export function partsAmiss(key: string, own: string, given: string) {
  const [has, now] = [partsOf(own), partsOf(given)];
  // Whether its own form says the number or not, a counted word has it to give.
  const known = isCounted(key) ? [...has, 'count'] : has;
  return {
    lost: has.filter((p) => !now.includes(p) && !(p === 'count' && isCounted(key))),
    unknown: now.filter((p) => !known.includes(p)),
  };
}

/** The same words with the staff's in the place of those they changed. */
export function withWords<T>(own: T, changed: Readonly<Record<string, string>>, under = ''): T {
  return Object.fromEntries(
    Object.entries(own as WordTree).map(([name, value]) => {
      const key = under + name;
      if (typeof value !== 'string') return [name, withWords(value, changed, `${key}.`)];
      const given = Object.hasOwn(changed, key) ? changed[key]! : '';
      const { lost, unknown } = partsAmiss(key, value, given);
      return [name, given && lost.length + unknown.length === 0 ? given : value];
    }),
  ) as T;
}
