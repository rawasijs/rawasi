import { keys } from '@/api/keys';

/** The campaigns' pages in the admin. */
export const PAGES = '/marketing/pages';
export const PAGES_KEY = [...keys.marketing, 'pages'] as const;
/** They are pages of the site too: in its list of them, and where its links lead. */
export const ON_THE_SITE = [keys.cms.pages, keys.cms.links] as const;
