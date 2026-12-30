import type { Site } from '@starter/api-types';

/** An item of the footer before anything is said in it. */
export const blankItem = {
  title: null,
  text: null,
  button: null,
  map: null,
  images: [],
  size: 'medium' as const,
  licences: [],
};

/** The identity before anyone changed it, as the API gives it. */
export const look: Site['look'] = {
  brand: null,
  accent: null,
  adminBrand: null,
  displayFont: 'Readex Pro',
  textFont: 'IBM Plex Sans Arabic',
  corners: 'soft',
  header: {
    ground: 'light',
    layout: 'start',
    logoSize: 'medium',
    menuSpace: 'normal',
    menuSize: 'normal',
    menuAlign: 'end',
    sticky: true,
    overFilm: true,
    search: true,
    language: true,
    button: null,
    notice: null,
  },
  footer: {
    ground: 'light',
    rss: true,
    note: null,
    legalLinks: false,
    rows: [
      {
        layout: '1-1-1-1',
        ground: 'inherit',
        space: 'normal',
        cells: (['about', 'links', 'contact', 'social'] as const).map((kind) => ({
          phoneHidden: false,
          items: [{ kind, ...blankItem }],
        })),
      },
    ],
  },
  darkLogo: null,
  icon: null,
};

/** The options before anyone changed them. */
export const options: Site['options'] = {
  pages: (['blog', 'contact', 'search'] as const).map((key) => ({
    ...{ key, enabled: true, title: null, intro: null },
  })),
  whatsapp: { enabled: true, label: null, message: null },
  closed: { enabled: false, title: null, text: null },
  contact: { formId: null },
};

/** The options with one of the site's own pages changed (closed, given its own words). */
export const optionsWith = (
  key: Site['options']['pages'][number]['key'],
  change: Partial<Site['options']['pages'][number]>,
): Site['options'] => ({
  ...options,
  pages: options.pages.map((p) => (p.key === key ? { ...p, ...change } : p)),
});

/** A site that measures nobody, and would ask first. */
export const tracking: Site['tracking'] = {
  codes: {},
  consent: { mode: 'ask', text: null, link: null },
};

export const seo: Site['seo'] = {
  titlePattern: null,
  organizationType: 'Organization',
  hideSite: false,
  blockAi: false,
  indexNow: true,
  verification: {},
  business: { hours: [], geo: null, priceRange: null, city: null },
};
