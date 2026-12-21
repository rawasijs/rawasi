import type { Locale } from '@rawasi/shared';
import type { Block } from './blocks';
import { inlineToText } from './inline';
import { sectionItems } from './sections';

/** What the site's owner is, as search engines name it (schema.org types). */
export const ORGANIZATION_TYPES = [
  'Organization',
  'LocalBusiness',
  'Restaurant',
  'Store',
  'ProfessionalService',
  'MedicalBusiness',
  'EducationalOrganization',
  'SoftwareApplication',
] as const;
export type OrganizationType = (typeof ORGANIZATION_TYPES)[number];

/** The kinds of business people walk into: their hours and their place are told to search engines. */
export const LOCAL_TYPES: readonly OrganizationType[] = [
  'LocalBusiness',
  'Restaurant',
  'Store',
  'ProfessionalService',
  'MedicalBusiness',
];

/** The days of the week, Saturday first as a Saudi week is read. */
export const BUSINESS_DAYS = ['Sa', 'Su', 'Mo', 'Tu', 'We', 'Th', 'Fr'] as const;
export type BusinessDay = (typeof BUSINESS_DAYS)[number];
const DAY_NAMES: Record<BusinessDay, string> = {
  Sa: 'Saturday',
  Su: 'Sunday',
  Mo: 'Monday',
  Tu: 'Tuesday',
  We: 'Wednesday',
  Th: 'Thursday',
  Fr: 'Friday',
};

/** Open on these days from `opens` to `closes` (`HH:MM`, 24 hours; a close before the opening is after midnight). */
export interface BusinessHours {
  days: readonly BusinessDay[];
  opens: string;
  closes: string;
}

/** Where a business is, and when it is open. */
export interface BusinessDetails {
  hours?: readonly BusinessHours[];
  geo?: { lat: number; lng: number } | null;
  /** `$` to `$$$$`, or a range in words. */
  priceRange?: string | null;
  city?: string | null;
}

/**
 * The point a map link shows: Google Maps' `@24.71,46.67`, `?q=24.71,46.67` or `ll=`, or the two
 * numbers alone. Null for anything else.
 */
export function pointOfMapLink(text: string): { lat: number; lng: number } | null {
  const found =
    /@(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)/.exec(text) ??
    /[?&](?:q|ll|query|center|destination)=(-?\d{1,3}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i.exec(
      text,
    ) ??
    /^\s*(-?\d{1,3}(?:\.\d+)?)\s*[,،]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(text);
  if (!found) return null;
  const lat = Number(found[1]);
  const lng = Number(found[2]);
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

export interface StructuredDataInput {
  site: {
    name: string;
    url: string;
    logo?: string | null;
    description?: string | null;
    type?: OrganizationType | null;
    email?: string | null;
    phone?: string | null;
    address?: string | null;
    /** The accounts elsewhere (`https://x.com/…`). */
    accounts?: readonly string[];
    /** Told only when `type` is a business people walk into (`LOCAL_TYPES`). */
    business?: BusinessDetails | null;
  };
  locale: Locale;
  page: {
    kind: 'home' | 'page' | 'post' | 'list';
    title: string;
    url: string;
    description?: string | null;
    image?: string | null;
    publishedAt?: string | null;
    modifiedAt?: string | null;
    author?: string | null;
  };
  /** From the home page to this one, both in. */
  trail?: readonly { name: string; url: string }[];
  /** The body: its questions are told to search engines. */
  blocks?: readonly Block[];
}

type Thing = Record<string, unknown>;
/** Without what is empty. */
const thing = (t: Thing): Thing =>
  Object.fromEntries(
    Object.entries(t).filter(
      ([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && v.length === 0),
    ),
  );

/** The questions and answers a body shows, its FAQ blocks' and its sections'. */
function questionsOf(blocks: readonly Block[]): { question: string; answer: string }[] {
  return blocks.flatMap((b) => {
    if (b.type === 'faq') return b.items;
    if (b.type !== 'section' || b.section !== 'questions') return [];
    return sectionItems(b.data).flatMap((d) =>
      typeof d.question === 'string' && typeof d.answer === 'string'
        ? [{ question: d.question, answer: d.answer }]
        : [],
    );
  });
}

/** A business's address, place, hours and prices, as schema.org says them. */
function localDetails(site: StructuredDataInput['site']): Thing {
  const b = site.business ?? {};
  const geo = b.geo;
  return thing({
    address:
      site.address || b.city
        ? thing({
            '@type': 'PostalAddress',
            streetAddress: site.address,
            addressLocality: b.city,
            addressCountry: 'SA',
          })
        : null,
    geo: geo ? { '@type': 'GeoCoordinates', latitude: geo.lat, longitude: geo.lng } : null,
    hasMap: geo ? `https://www.google.com/maps?q=${geo.lat},${geo.lng}` : null,
    priceRange: b.priceRange,
    openingHoursSpecification: (b.hours ?? [])
      .filter((h) => h.days.length > 0)
      .map((h) => ({
        '@type': 'OpeningHoursSpecification',
        dayOfWeek: h.days.map((d) => DAY_NAMES[d]),
        opens: h.opens,
        closes: h.closes,
      })),
  });
}

/**
 * What a page is, in schema.org's words (JSON-LD): who the site belongs to, the page or article,
 * the way to it and its questions. Put it in the page with `jsonLd`.
 */
export function structuredData(input: StructuredDataInput): Thing {
  const { site, page } = input;
  const owner = `${site.url}/#owner`;
  const graph: Thing[] = [
    thing({
      '@type': site.type ?? 'Organization',
      '@id': owner,
      name: site.name,
      url: site.url,
      logo: site.logo,
      image: site.logo,
      description: site.description,
      email: site.email,
      telephone: site.phone,
      address: site.address,
      sameAs: site.accounts,
      ...(site.type && LOCAL_TYPES.includes(site.type) ? localDetails(site) : {}),
    }),
  ];
  if (page.kind === 'home')
    graph.push(
      thing({
        '@type': 'WebSite',
        '@id': `${site.url}/#site`,
        name: site.name,
        url: site.url,
        inLanguage: input.locale,
        publisher: { '@id': owner },
      }),
    );
  graph.push(
    thing({
      '@type': { home: 'WebPage', page: 'WebPage', post: 'BlogPosting', list: 'CollectionPage' }[
        page.kind
      ],
      '@id': `${page.url}#page`,
      [page.kind === 'post' ? 'headline' : 'name']: page.title,
      url: page.url,
      description: page.description,
      image: page.image,
      inLanguage: input.locale,
      datePublished: page.publishedAt,
      dateModified: page.modifiedAt,
      author: page.author ? { '@type': 'Person', name: page.author } : null,
      publisher: { '@id': owner },
    }),
  );
  if (input.trail && input.trail.length > 1)
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: input.trail.map((step, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: step.name,
        item: step.url,
      })),
    });
  const questions = questionsOf(input.blocks ?? []);
  if (questions.length > 0)
    graph.push({
      '@type': 'FAQPage',
      mainEntity: questions.map((q) => ({
        '@type': 'Question',
        name: q.question,
        acceptedAnswer: { '@type': 'Answer', text: inlineToText(q.answer) },
      })),
    });
  return { '@context': 'https://schema.org', '@graph': graph };
}

/** JSON for a `<script type="application/ld+json">`: no text in it can close the script. */
export const jsonLd = (data: unknown): string =>
  JSON.stringify(data)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
