import { normalizeDigits, stripDiacritics } from '@rawasi/shared';

/** The longest slug: a readable address, well under what browsers and search engines keep. */
export const SLUG_MAX_LENGTH = 80;

/** Lower-case letters of any script (Arabic among them), Latin digits, single hyphens between. */
const SLUG = /^[\p{Ll}\p{Lo}0-9]+(?:-[\p{Ll}\p{Lo}0-9]+)*$/u;

/**
 * A title as the last part of an address: «من نحن» → `من-نحن`, «About Us!» → `about-us`,
 * «الأسئلةُ الشائعة؟» → `الأسئلة-الشائعة`. Arabic letters stay (browsers show them as typed);
 * tashkeel and tatweel go, Arabic-Indic digits become Latin, everything that is not a letter or a
 * digit becomes one hyphen. Cut to `maxLength` at a hyphen when there is one. May be empty (a
 * title of punctuation only): the caller then asks for a slug.
 */
export function slugify(text: string, maxLength = SLUG_MAX_LENGTH): string {
  const slug = stripDiacritics(normalizeDigits(text.normalize('NFKC')))
    .toLowerCase()
    .replace(/[^\p{Ll}\p{Lo}0-9]+/gu, '-')
    .replace(/^-+|-+$/g, '');
  if (slug.length <= maxLength) return slug;
  const cut = slug.slice(0, maxLength);
  const hyphen = cut.lastIndexOf('-');
  return (hyphen > maxLength / 2 ? cut.slice(0, hyphen) : cut).replace(/-+$/, '');
}

/** Whether a value is a slug as `slugify` makes them (and no longer than `maxLength`). */
export function isSlug(value: unknown, maxLength = SLUG_MAX_LENGTH): value is string {
  return typeof value === 'string' && value.length <= maxLength && SLUG.test(value);
}

/**
 * `base`, or the first of `base-2`, `base-3`… not in `taken` (the slugs already used where this
 * one must be unique). The number never pushes the slug past `maxLength`.
 */
export function nextFreeSlug(
  base: string,
  taken: Iterable<string>,
  maxLength = SLUG_MAX_LENGTH,
): string {
  const used = new Set(taken);
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) {
    const suffix = `-${n}`;
    const head = base.slice(0, maxLength - suffix.length).replace(/-+$/, '');
    const candidate = `${head}${suffix}`;
    if (!used.has(candidate)) return candidate;
  }
}
