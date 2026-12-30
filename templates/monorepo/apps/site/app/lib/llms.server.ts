import type { SiteApi } from '@starter/api-client';
import type { PageCard, Site } from '@starter/api-types';
import { sitePaths } from '@starter/shared';
import { CACHE } from './cache';
import { stringsFor } from './i18n';
import { isOpen, pageWords } from './options';
import { absoluteUrl } from './seo';

/** Said in one line, and never read as the end of a link. */
const line = (text: string) => text.replace(/[[\]]/g, '').replace(/\s+/g, ' ').trim();

/**
 * `/llms.txt`: what AI assistants read about the site (llmstxt.org): its name and what it says of
 * itself, its pages with the line under each one's title, those of a folder under the folder's name,
 * and how to reach its people. Nothing a visitor would not find.
 */
export function llmsTxt(
  siteUrl: string,
  site: Pick<
    Site,
    | 'locale'
    | 'name'
    | 'tagline'
    | 'description'
    | 'email'
    | 'phone'
    | 'whatsapp'
    | 'offices'
    | 'words'
    | 'options'
  >,
  pages: readonly PageCard[],
): string {
  const words = stringsFor(site.locale, site);
  const link = (title: string, path: string, about?: string | null) =>
    `- [${line(title)}](${absoluteUrl(siteUrl, path)})${about ? `: ${line(about)}` : ''}`;
  const linkTo = (p: PageCard) => link(p.title, p.path, p.excerpt);
  const folders = [...new Set(pages.flatMap((p) => p.folder ?? []))];
  // A folder's own page (`/services`) is the first of its pages, and gives them their name.
  const front = (folder: string) => pages.find((p) => !p.folder && p.slug === folder);
  const alone = pages.filter((p) => !p.folder && !folders.includes(p.slug));
  const own = [
    ...(isOpen(site.options, 'blog') ? (['blog'] as const) : []),
    ...(isOpen(site.options, 'contact') ? (['contact'] as const) : []),
  ].map((key) => {
    const { title, subtitle } = pageWords(site.options, key, words[key]);
    return link(title, sitePaths[key](site.locale), subtitle);
  });
  const reach = [
    site.email && `- ${words.contact.email}: ${site.email}`,
    site.phone && `- ${words.contact.phone}: ${site.phone}`,
    site.whatsapp && `- ${words.contact.whatsapp}: ${site.whatsapp}`,
    ...site.offices.map(
      (o) =>
        `- ${[o.name, o.address, o.phone, o.mapUrl]
          .filter((x) => x)
          .map((x) => (x === o.mapUrl ? x : line(x!)))
          .join(' · ')}`,
    ),
  ].filter(Boolean);
  const about = site.description || site.tagline;
  return [
    `# ${line(site.name)}`,
    ...(about ? [`> ${line(about)}`] : []),
    [
      `## ${words.nav.home}`,
      link(site.name, sitePaths.home(site.locale)),
      ...alone.map(linkTo),
      ...own,
    ].join('\n'),
    ...folders.map((folder) => {
      const first = front(folder);
      return [
        `## ${line(first?.title ?? folder.replaceAll('-', ' '))}`,
        ...(first ? [linkTo(first)] : []),
        ...pages.filter((p) => p.folder === folder).map(linkTo),
      ].join('\n');
    }),
    ...(reach.length > 0 ? [[`## ${words.contact.info}`, ...reach].join('\n')] : []),
  ]
    .join('\n\n')
    .concat('\n');
}

/** In English when the site has pages in it, which every assistant reads well; else in Arabic. */
export async function llmsResponse(client: SiteApi, siteUrl: string): Promise<Response> {
  const [english, { seo }] = await Promise.all([
    client.pages({ locale: 'en' }),
    client.details({ locale: 'en' }),
  ]);
  // A site kept out of search, or closed to the robots of AI, has nothing to tell an assistant.
  if (seo.hideSite || seo.blockAi) return new Response('Not Found', { status: 404 });
  const locale = english.length > 0 ? 'en' : 'ar';
  const [site, pages] = await Promise.all([
    client.details({ locale }),
    locale === 'en' ? english : client.pages({ locale }),
  ]);
  return new Response(llmsTxt(siteUrl, site, pages), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': CACHE.file },
  });
}
