import type { Site } from '@starter/api-types';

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
          items: [{ kind, title: null, text: null, button: null }],
        })),
      },
    ],
  },
  darkLogo: null,
  icon: null,
};

export const seo: Site['seo'] = {
  titlePattern: null,
  organizationType: 'Organization',
  hideSite: false,
  blockAi: false,
  indexNow: true,
  verification: {},
  analytics: {},
  business: { hours: [], geo: null, priceRange: null, city: null },
};
