import type { CmsOptions, LocalizedText, SitePageOption } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { sameData } from '@/lib/same';
import { localized, usually, wordsOf, type Words } from '../words';

/** Every text of the options a text to type in, nothing missing. */
type Typed<T> = {
  [K in keyof T]: NonNullable<T[K]> extends LocalizedText
    ? Words
    : T[K] extends boolean | string
      ? T[K]
      : Typed<T[K]>;
};
export type OptionValues = Typed<Omit<CmsOptions, 'pages' | 'contact'>> & {
  pages: Typed<SitePageOption>[];
  /** The form the contact page shows; `''`: the site's own. */
  contactForm: string;
};

export const valuesOf = ({
  pages,
  buttons: { whatsapp },
  closed,
  contact,
}: CmsOptions): OptionValues => ({
  pages: pages.map((p) => ({ ...p, title: wordsOf(p.title), intro: wordsOf(p.intro) })),
  buttons: {
    whatsapp: {
      ...whatsapp,
      label: wordsOf(whatsapp.label),
      message: wordsOf(whatsapp.message),
    },
  },
  closed: { ...closed, title: wordsOf(closed.title), text: wordsOf(closed.text) },
  contactForm: contact.formId ?? '',
});

export const bodyOf = ({
  pages,
  buttons: { whatsapp },
  closed,
  contactForm,
}: OptionValues): CmsOptions => ({
  pages: pages.map((p) => ({ ...p, title: localized(p.title), intro: localized(p.intro) })),
  buttons: {
    whatsapp: {
      ...whatsapp,
      label: localized(whatsapp.label),
      message: localized(whatsapp.message),
    },
  },
  closed: { ...closed, title: localized(closed.title), text: localized(closed.text) },
  contact: { formId: contactForm || null },
});

const PARTS = ['pages', 'buttons', 'closed', 'contact'] as const;

/** What was changed here, over what is saved now: someone else may have changed another part. */
export function mergeOptions(now: CmsOptions, first: OptionValues, typed: OptionValues) {
  const [was, is] = [bodyOf(first), bodyOf(typed)];
  const changed = PARTS.filter((part) => !sameData(was[part], is[part]));
  return { ...now, ...Object.fromEntries(changed.map((part) => [part, is[part]])) };
}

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
