import type { CmsSettings, UpdateCmsSettings } from '@starter/api-types';
import { localized, wordsOf, type Words } from '../words';

/** The most offices the site lists: the API refuses more. */
export const OFFICES_MAX = 10;

/** An office as it is typed; `id` only tells the rows apart while they move. */
export interface OfficeValues {
  id: string;
  name: Words;
  address: Words;
  mapUrl: string;
  phone: string;
}

export const officeValues = (offices: CmsSettings['offices']): OfficeValues[] =>
  offices.map((o, i) => ({
    id: `saved-${i}`,
    name: wordsOf(o.name),
    address: wordsOf(o.address),
    mapUrl: o.mapUrl,
    phone: o.phone ?? '',
  }));

export const officesBody = (offices: OfficeValues[]): UpdateCmsSettings['offices'] =>
  offices.map((o) => ({
    // Without a name it is sent empty: the API says which office has none.
    name: localized(o.name) ?? { ar: '' },
    address: localized(o.address),
    mapUrl: o.mapUrl.trim(),
    phone: o.phone.trim() || null,
  }));

/** The link in what was pasted: the Maps app shares a place's name with its link after it. */
export const mapLinkIn = (text: string): string =>
  text.includes('<') ? text : (/https?:\/\/\S+/.exec(text)?.[0] ?? text);
