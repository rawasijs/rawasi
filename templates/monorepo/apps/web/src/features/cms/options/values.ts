import type { CmsOptions, LocalizedText, SitePageOption } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { siteAr, siteEn, type SiteStrings } from '@starter/strings';
import { sameData } from '@/lib/same';
import { localized, wordsOf, type Words } from '../words';

/** Every text of the options a text to type in, nothing missing. */
type Typed<T> = {
  [K in keyof T]: NonNullable<T[K]> extends LocalizedText
    ? Words
    : T[K] extends boolean | string
      ? T[K]
      : Typed<T[K]>;
};
export type OptionValues = Typed<Omit<CmsOptions, 'pages'>> & { pages: Typed<SitePageOption>[] };

export const valuesOf = ({ pages, buttons: { whatsapp }, closed }: CmsOptions): OptionValues => ({
  pages: pages.map((p) => ({ ...p, title: wordsOf(p.title), intro: wordsOf(p.intro) })),
  buttons: {
    whatsapp: {
      ...whatsapp,
      label: wordsOf(whatsapp.label),
      message: wordsOf(whatsapp.message),
    },
  },
  closed: { ...closed, title: wordsOf(closed.title), text: wordsOf(closed.text) },
});

export const bodyOf = ({ pages, buttons: { whatsapp }, closed }: OptionValues): CmsOptions => ({
  pages: pages.map((p) => ({ ...p, title: localized(p.title), intro: localized(p.intro) })),
  buttons: {
    whatsapp: {
      ...whatsapp,
      label: localized(whatsapp.label),
      message: localized(whatsapp.message),
    },
  },
  closed: { ...closed, title: localized(closed.title), text: localized(closed.text) },
});

const PARTS = ['pages', 'buttons', 'closed'] as const;

/** What was changed here, over what is saved now: someone else may have changed another part. */
export function mergeOptions(now: CmsOptions, first: OptionValues, typed: OptionValues) {
  const [was, is] = [bodyOf(first), bodyOf(typed)];
  const changed = PARTS.filter((part) => !sameData(was[part], is[part]));
  return { ...now, ...Object.fromEntries(changed.map((part) => [part, is[part]])) };
}

/** A word of the site's own, in both languages. */
const usually = (of: (site: SiteStrings) => string): Words => ({ ar: of(siteAr), en: of(siteEn) });

/** The site's ready pages: what each says until the staff write theirs, and where it is. */
export const READY_PAGES: Record<
  SitePageOption['key'],
  { title: Words; intro: Words | null; path: string }
> = {
  blog: {
    title: usually((s) => s.blog.title),
    intro: usually((s) => s.blog.subtitle),
    path: sitePaths.blog('ar'),
  },
  contact: {
    title: usually((s) => s.contact.title),
    intro: usually((s) => s.contact.subtitle),
    path: sitePaths.contact('ar'),
  },
  search: { title: usually((s) => s.search.title), intro: null, path: sitePaths.search('ar') },
};
export const WHATSAPP_LABEL = usually((s) => s.whatsappButton);
export const CLOSED = {
  title: usually((s) => s.closed.title),
  text: usually((s) => s.closed.text),
};
