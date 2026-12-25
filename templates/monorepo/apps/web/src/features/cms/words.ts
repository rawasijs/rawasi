import type { LocalizedText } from '@starter/api-types';
import { siteAr, siteEn, type SiteStrings } from '@starter/strings';

/** A text in both languages as a form holds it: what is not written is empty. */
export interface Words {
  ar: string;
  en: string;
}

export const wordsOf = (text: LocalizedText | null | undefined): Words => ({
  ar: text?.ar ?? '',
  en: text?.en ?? '',
});

/** What the site says by itself, in both languages. */
export const usually = (of: (site: SiteStrings) => string): Words => ({
  ar: of(siteAr),
  en: of(siteEn),
});

/** As the API takes it, null when nothing is written. English alone is for the API to refuse. */
export function localized({ ar, en }: Words): LocalizedText | null {
  return ar.trim() || en.trim() ? { ar: ar.trim(), en: en.trim() || null } : null;
}
