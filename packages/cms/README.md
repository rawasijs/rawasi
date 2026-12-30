# @rawasi/cms

The rules a site's content keeps, the same in the API that stores it, the admin that edits it and
the public site that shows it: content blocks, safe inline formatting, Arabic-aware slugs,
publishing with scheduling, SEO tags, menus, sitemaps and RSS.

Pure: no database, no HTTP, no clock. The starter's CMS (`create-rawasi`) is built on it.

```bash
pnpm add @rawasi/cms
```

## Blocks

A body is a list of blocks the editor fills and the site draws: `heading` (levels 2–4),
`paragraph`, `list` (bullets or numbers), `quote`, `image` (a media library id), `video` (YouTube
or Vimeo), `button`, `divider` and `faq`. Never HTML.

```ts
import { validateBlocks, blocksToText, excerptOf, readingMinutes, mediaIdsOf } from '@rawasi/cms';

const { blocks, errors } = validateBlocks(dto.blocks); // trimmed, unknown fields dropped
if (errors.length) throw badRequest(errors); // [{ path: '3.text', code: 'BLOCK_TEXT_REQUIRED' }]

excerptOf(blocks, 200); // a summary from the first paragraphs, cut at a word
readingMinutes(blocks); // 4
mediaIdsOf(blocks); // the images to look up, once each
blocksToText(blocks); // the words, for search
outlineOf(blocks); // headings with their anchors: a table of contents
blocksToHtml(blocks, { media: (id) => library.get(id) }); // escaped HTML for RSS and emails
videoEmbedUrl('https://youtu.be/…'); // the player address, or null: only YouTube and Vimeo
```

Text in paragraphs, lists, quotes and answers may carry `**bold**`, `*italic*` and
`[a link](/about)`. `parseInline` gives nodes to draw (React, React Native), `inlineToHtml` escaped
HTML, `inlineToText` the words. Links pass `safeHref`: `https://`, `mailto:`, `tel:`, a path on the
site or an anchor; `javascript:` and the like stay text.

## Sections

A `section` block is a full-width part of a page: films that change with the scroll, numbers, plans,
a call to action. Each type is described once; the API checks what is saved against the description,
the admin draws its form from it, and the site has a component for it.

```ts
import { sectionCatalog, validateBlocks, newSection, liveBlocks } from '@rawasi/cms';

const SECTIONS = sectionCatalog({
  type: 'branches', // beside the core ones: scenes, film, steps, numbers, cards, split…
  group: 'content',
  fields: [
    { name: 'title', kind: 'text', required: true, max: 160 },
    { name: 'items', kind: 'items', min: 1, fields: [{ name: 'media', kind: 'media' }] },
  ],
});
validateBlocks(dto.blocks, SECTIONS); // a hidden section may be unfinished
newSection(SECTIONS.branches); // empty, as the editor adds it
liveBlocks(blocks, now); // without the hidden ones and those outside their dates
```

A section may carry `phone`: the same shape as `data` with only what differs on phones (words,
links, files). `phoneData(block)` is what a phone shows, `hasPhone(block)` whether it differs.

A field's `kind` is `text`, `longText`, `lines`, `media`, `choice`, `toggle`, `link`, `date` (a day,
`2026-12-31`), `icon`, `pick` (a record of the app's own) or `items` (entries with fields of their own).

A `pick` field holds a record's id, from the list its `from` names (`{ name: 'form', kind: 'pick',
from: 'forms' }`). The package checks that it is an id; `picksOf(blocks, SECTIONS)` gives each one with
its list and its place, for the app to check that the record is there and to know what uses it.

A `media` field holds `{ id, x, y }`: a file of the library and the point of it that stays in view
when a screen crops it. `mediaIdsOf` finds them all.

## Links

A link is picked, not typed: `readLink` says what an address opens and `writeLink` writes what was
picked, one way for every screen.

```ts
import { contactHref, linksOf, readLink, sitePathsOf, writeLink } from '@rawasi/cms';

readLink('/من-نحن?from=bar'); // { kind: 'site', path: '/من-نحن' }
writeLink({ kind: 'whatsapp', number: '', text: 'أبي عرض سعر' }); // '/whatsapp?text=…'
writeLink({ kind: 'web', url: 'example.com/offer' }); // 'https://example.com/offer'

// The site's own contacts are addresses of its own (/whatsapp, /call, /email): a button that opens
// one follows the settings, so a number is changed once. Null: nothing to open, leave the button out.
contactHref('/whatsapp?text=…', { whatsapp: '+966551234567' }); // 'https://wa.me/966551234567?text=…'

// Every link a body has, in its buttons, its texts and its sections, with where it stands.
const links = linksOf(blocks, SECTIONS); // [{ path: '2.href', href: '/contact' }]
sitePathsOf(links.map((l) => l.href)); // the site's pages among them, decoded, once each
```

Keep `sitePathsOf` beside each entry when it is saved: which pages lead to a page, and which links
open nothing, are then one query. `sitePathOf(href)` is the address two links are compared by.

## Slugs

```ts
slugify('من نحن'); // 'من-نحن'
slugify('About Us!'); // 'about-us'
isSlug('من-نحن'); // true
nextFreeSlug('news', ['news', 'news-2']); // 'news-3'
```

Arabic letters stay; tashkeel and tatweel go; Arabic-Indic digits become Latin.

## Publishing

Stored: `draft`, `published` or `archived`, with `publishedAt`. A published entry whose time is
ahead is `scheduled`: no job publishes it, the public queries ask for `publishedAt <= now`.

```ts
publishState(post, now); // 'draft' | 'scheduled' | 'published' | 'archived'
isLive(post, now); // what the public may see
```

## SEO, menus and feeds

```ts
const { title, meta, links } = seoTags({
  title: post.title,
  siteName,
  description: post.excerpt,
  url: `https://example.com/blog/${post.slug}`,
  image: cover?.url,
  locale: 'ar',
  type: 'article',
  publishedAt: post.publishedAt,
  alternates: [{ locale: 'en', url: 'https://example.com/en/blog/…' }],
});

seoChecks({ siteName, title, seoTitle, … }); // [{ code: 'TITLE_SHORT', level: 'warn', count: 13 }]
seoScore(checks); // out of 100; from 80 a page is in good shape
jsonLd(structuredData({ … })); // schema.org: the organization, the page, breadcrumbs, questions
// a business people visit (LOCAL_TYPES) with `site.business`: hours, map point, city, prices
pointOfMapLink('https://www.google.com/maps/place/x/@24.71,46.67,15z'); // { lat: 24.71, lng: 46.67 }

// a place on Google Maps, from its share link or its «Embed a map» code
const address = mapAddressIn(pasted); // isMapAddress(address): refuse anything else
mapOf(address); // { url, embed }: the link that opens it, the map to draw (null for a short link)
drawnAt(landed); // the map for where a short link led; mapIn(embed, 'ar') in the page's language

validateMenu(items); // two levels, labels, links and icons checked
isActiveHref('/blog', location.pathname); // the current link

sitemapXml([{ loc, lastmod, alternates, images }]); // images: for image search
rssXml({ title, link, description, language: 'ar', items });
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
