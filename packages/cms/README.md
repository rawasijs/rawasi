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

validateMenu(items); // two levels, labels and links checked
isActiveHref('/blog', location.pathname); // the current link

sitemapXml([{ loc, lastmod, alternates }]);
rssXml({ title, link, description, language: 'ar', items });
```

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
