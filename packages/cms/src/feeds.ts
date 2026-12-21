const XML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&apos;',
};

/** Whether XML 1.0 can hold a character: no control characters (tab and new lines aside), no U+FFFE or U+FFFF. */
function xmlChar(c: string): boolean {
  const code = c.charCodeAt(0);
  return (
    code === 0x9 ||
    code === 0xa ||
    code === 0xd ||
    (code >= 0x20 && code !== 0xfffe && code !== 0xffff)
  );
}

/** Text safe in XML, the characters it cannot hold removed. */
export function escapeXml(text: string): string {
  return [...text]
    .filter(xmlChar)
    .join('')
    .replace(/[&<>"']/g, (c) => XML_ESCAPES[c] ?? c);
}

const date = (value: string | Date): Date => (value instanceof Date ? value : new Date(value));

/** One address in a sitemap, with the same page in other languages. */
export interface SitemapUrl {
  /** Absolute. */
  loc: string;
  lastmod?: string | Date | null;
  alternates?: { hreflang: string; href: string }[];
  /** The pictures it shows, absolute: they are found in image search through it. */
  images?: string[];
}

/**
 * A sitemap (sitemaps.org), with `xhtml:link` alternates where a page has other languages and
 * `image:image` for the pictures it shows.
 */
export function sitemapXml(urls: readonly SitemapUrl[]): string {
  const body = urls
    .map((u) => {
      const lastmod = u.lastmod ? `<lastmod>${date(u.lastmod).toISOString()}</lastmod>` : '';
      const alternates = (u.alternates ?? [])
        .map(
          (a) =>
            `<xhtml:link rel="alternate" hreflang="${escapeXml(a.hreflang)}" href="${escapeXml(a.href)}"/>`,
        )
        .join('');
      // A thousand at most, as the sitemaps' image extension allows.
      const images = (u.images ?? [])
        .slice(0, 1000)
        .map((src) => `<image:image><image:loc>${escapeXml(src)}</image:loc></image:image>`)
        .join('');
      return `<url><loc>${escapeXml(u.loc)}</loc>${lastmod}${alternates}${images}</url>`;
    })
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${body}\n</urlset>\n`;
}

export interface FeedItem {
  title: string;
  /** Absolute. */
  link: string;
  /** Stays the same when the title or the address changes (the post's id); default `link`. */
  guid?: string;
  publishedAt: string | Date;
  description?: string | null;
  /** The whole post as HTML (`blocksToHtml`), for readers that show it. */
  contentHtml?: string | null;
  categories?: string[];
}

export interface Feed {
  title: string;
  /** The site's address. */
  link: string;
  description: string;
  /** `ar`, `en`. */
  language: string;
  /** Where this feed is served (atom:link rel=self). */
  selfUrl?: string;
  items: readonly FeedItem[];
}

const cdata = (text: string) => `<![CDATA[${text.replaceAll(']]>', ']]]]><![CDATA[>')}]]>`;

/** An RSS 2.0 feed: titles, links, dates in RFC 822, the whole post when given. */
export function rssXml(feed: Feed): string {
  const items = feed.items
    .map((i) => {
      const guid = i.guid ?? i.link;
      return [
        '<item>',
        `<title>${escapeXml(i.title)}</title>`,
        `<link>${escapeXml(i.link)}</link>`,
        `<guid isPermaLink="${guid === i.link}">${escapeXml(guid)}</guid>`,
        `<pubDate>${date(i.publishedAt).toUTCString()}</pubDate>`,
        i.description ? `<description>${escapeXml(i.description)}</description>` : '',
        ...(i.categories ?? []).map((c) => `<category>${escapeXml(c)}</category>`),
        i.contentHtml ? `<content:encoded>${cdata(i.contentHtml)}</content:encoded>` : '',
        '</item>',
      ].join('');
    })
    .join('\n');
  const newest = feed.items.map((i) => date(i.publishedAt).getTime()).sort((a, b) => b - a)[0];
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/">',
    '<channel>',
    `<title>${escapeXml(feed.title)}</title>`,
    `<link>${escapeXml(feed.link)}</link>`,
    `<description>${escapeXml(feed.description)}</description>`,
    `<language>${escapeXml(feed.language)}</language>`,
    feed.selfUrl
      ? `<atom:link href="${escapeXml(feed.selfUrl)}" rel="self" type="application/rss+xml"/>`
      : '',
    newest !== undefined ? `<lastBuildDate>${new Date(newest).toUTCString()}</lastBuildDate>` : '',
    items,
    '</channel>',
    '</rss>',
    '',
  ]
    .filter((line) => line !== '')
    .join('\n')
    .concat('\n');
}
