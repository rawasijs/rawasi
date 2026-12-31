---
title: The CMS and the site
description: The site's pages, posts, media and menus, managed from the admin and served by a public site search engines read.
---

Every project started from `create-rawasi` has a full content management system, in three places:

```
apps/api    modules/cms: pages, posts, categories, media, menus, options, settings, messages, redirects
apps/web    the admin's «الموقع», «رسائل الموقع» and «الإعدادات»: all of the above, with a drag and drop editor, the identity and SEO
apps/site   the public site: server-rendered (React Router), Arabic at the root and English under /en
```

The rules all three need (blocks, safe links, Arabic slugs, scheduled publishing, SEO tags, the
sitemap and RSS) are in one package: `@rawasi/cms`.

## Start

```bash
pnpm db:setup   # the tables, and a first site: home, about, privacy, a post, menus
pnpm dev        # the API, the admin (web: «الموقع» in the menu) and the site (http://localhost:5174)
```

`db:seed` makes the first site once (while the site has no settings yet), then leaves it to you.

**«أكمل موقعك»** on the admin's home page says what the site still lacks: its logo, its home page, its
menu, an email, a mobile, WhatsApp and accounts, links that open nothing, pages with no English
version, a tool that measures. Each line opens where it is done, and goes once it is.

## The page editor: drag and drop on the site itself

A page is built from full-width **sections**. The editor takes the whole screen: one pane of tools (the
sections, the chosen section's settings, or the page's), and the rest for the site as a visitor will
see it, on a computer or a phone. **«عرض كامل»** (full view) folds the tools and gives the site the
whole window (Esc brings them back):

- **Drag** a section from the library to its place on the page, or put the sections in order by
  dragging them in the list (or from the keyboard: Space, then the arrows).
- **Click** any section on the page for its settings, and **type over a text** where it stands.
- Each section has its content, its look (ground, spacing) and when it shows (hidden, phones only,
  between two dates).
- Undo and redo, copies, ⌘S to save. Nothing is on the site before a save, and leaving a page with
  something unsaved asks first.
- **A phone version:** in the phone view, what is written or chosen for a section (a tall film, a
  shorter title, another link) shows on phones only; what is left empty stays as on a computer. The
  look and when it shows are shared, and an entry's phone words follow it when the list is reordered.
- **The page's frame:** the site's menu and footer around it, or «مختصر» (the logo, the number to call
  and the policies only: an offer or a campaign nobody should wander off from), or nothing at all.
- **Copy a page:** a whole copy of it, a draft at an address of its own, to start one like it.
- **The home page** is marked in the list, and any published Arabic page becomes it with a button,
  its translation with it.

| Group     | Sections                                                                                                               |
| --------- | ---------------------------------------------------------------------------------------------------------------------- |
| Cinematic | films that change with the scroll, a wide film with a line over it, steps beside a changing picture                    |
| Content   | numbers, cards, text and picture, before and after, a gallery, customers' words, questions, logos, the latest posts    |
| Action    | the page's opening, plans and prices, an offer with its price and the days left, a request form, a last call to action |
| Text      | heading, paragraph, image, list, quote, button, YouTube or Vimeo video, questions, divider                             |

The preview is the site itself in a frame (`/studio`): only the admin's address may open it
(`APP_URL` in `apps/site`), and it saves nothing. When the site is not running, pages can still be
changed and saved, without a preview.

### One section on many pages

A call to action, the partners' logos, your figures: a section every page repeats is tiresome to change in
each. Open it in the page builder, press **«اجعله مشتركاً»** (share it) and name it: it is kept once in
«الأقسام المشتركة» (shared sections), and goes on any page from the library («قسم مشترك»). A change on its own
page shows at once on every page that has it, so it is for those who may publish.

Each page says when it shows there and on which devices; its words and its look are in one place. Its page
says where it shows, and it is not deleted while a page shows it. Its links and pictures are counted as a
page's are: “links that open nothing” names it, and a picture in it is not deleted.

### A page for an offer or a campaign

Four sections are enough for a page you advertise: **the page's opening** (the title, the buttons, a few
figures that reassure), then **a gallery** or **customers' words**, then **the offer**, then **the
request form**. Give it the «مختصر» (minimal) frame, so that nobody wanders off from it.

- **The offer** has its price, the price before, its points and its last day. The site works out what is
  left by itself (“6 days left”, “the last day”); after that day it says the offer has ended and takes
  its button away, even on a page a CDN keeps.
- **The request form** arrives in «رسائل الموقع» (messages) with the page's name. You choose what it asks for
  (the name and mobile only, a message with them, or every field) or
  [a form you build](#forms-you-build-yourself), the button's words, and what the
  visitor reads once it is sent. Beside it stand what you promise and a WhatsApp button for those who
  prefer it. Any section's button leads to it: “a part of this page” in the link picker.

With [marketing](../marketing/), a campaign's page starts from a template, has a link and a QR code for
each place it is shared in, and says where each request came from and what it cost.

### Add a section of your own

A section is a description and a component. Its form in the admin is drawn from the description.

```ts
// apps/api/src/modules/cms/common/sections.ts
export const SECTIONS = sectionCatalog({
  type: 'branches',
  group: 'content',
  fields: [
    { name: 'title', kind: 'text', required: true },
    { name: 'items', kind: 'items', min: 1, max: 12, fields: [{ name: 'title', kind: 'text' }] },
  ],
});
```

A field's kind is `text`, `longText`, `lines` (a line for each point), `media`, `link`, `choice`,
`toggle`, `date`, `icon` or `items`. Then its component in `SECTIONS` in `apps/site/app/components/sections/index.tsx`, and its Arabic
name in `cms.sections.types` in `packages/strings` (new fields' names in `cms.sections.fields`).

## Links: picked, never typed

Every button or link of the site (in sections, texts, menus, the header and footer, redirects) is
picked in one dialog: a page, a post or a category **by its name**, a part of the same page, WhatsApp
with a message ready, a call, an email, or an address elsewhere.

- **Your numbers in one place:** a button that opens the site's WhatsApp, number or email
  (`/whatsapp`, `/call`, `/email`) follows the settings: change the number once and every button
  changes. With no number in the settings, its button is not shown.
- **A link that opens nothing says so:** its state stands beside it: a draft, scheduled, archived,
  closed, or not there.
- **No visitor meets a dead end in the menu:** a link in the menus or in the header's and footer's
  buttons to a page not published yet is hidden, and shows by itself once the page is.
- **Before a page is hidden or deleted,** the admin says what leads to it: menus, buttons, redirects,
  pages and posts. A file in the library says where it is shown.
- **Broken links** are on the search page: every link visitors meet that opens nothing, the most met
  first, with where it is.

The links inside pages and posts are kept at each save: a page not saved since the project was
upgraded to this version is not counted until it is saved once.

## The site's options

«خيارات الموقع» in the settings is for what the site has by itself, beside what you write:

- **The ready pages** (the blog, search, contact): each is open or closed, with a title and a first
  line in your words, in Arabic and English. A closed one does not open and nothing leads to it;
  closing the blog also takes its posts out of search, the RSS feed and the sitemap.
- **The WhatsApp button** that floats on every page, with its first message.
- **The «closed» sign:** shown in place of every page, in your words with how to reach you, answered
  with a 503 so that search engines keep the site. It is a sign, not a lock: the API still answers
  what is published to whoever asks it. Keep what nobody should see a draft. Previews of drafts work
  as always.

The site reads them from `site.options` (`openPage` and `pageWords` in `apps/site/app/lib`). A page
your project builds in the site (a calculator, a map of branches) goes in `SITE_PAGES` in
`apps/api/src/modules/cms/common/site-pages.ts`, so the link picker offers it, and in `OPTION_PAGES`
too when it is to be opened and closed from here; then `pnpm api:types`, and the type check names
what is left.

### The site's own words

«كلمات الموقع» in the settings is for what the site says by itself on every page: “Read the post”,
what a form answers, the consent buttons, the “not found” page. Write yours in Arabic or English in
place of the usual one; an empty field keeps it. What the site puts a value in, like `{{name}}` in “By
{{name}}”, stays in your words: they are not saved without it. What has a place of its own (the blog's
title, the WhatsApp button's words, the closed sign, the consent bar's text) is written there alone.

The usual words are in `packages/strings/src/site.ts`; one you add there shows here by itself. Only
what was changed is kept (`GET` and `PATCH /cms/words`), and the site reads it with `useStrings()` or
`stringsFor(locale, site)`.

## The identity, from the admin

«الهوية» changes the look of the site and the admin together, tried on your own site before a save:

- **The brand colour:** every other colour is worked out from it, light and dark; one too pale is
  darkened until words read on it. An accent for titles and buttons, and a colour of the admin's own
  if you want one.
- **The logo:** for light grounds, for dark ones, and the browser's icon. They show on the site, in
  the admin's menu and on the sign-in page.
- **The header:** its ground, where the logo stands and its size, whether it stays while scrolling, a
  notice above it, and its button: it stays in sight on phones, and search and the language go into
  the menu. Its links: where they stand (by the logo, in the middle, by the buttons), the room between
  them and their size. What does not fit moves to «More» by itself, and a long list under a link opens
  in columns. The links and their icons are set in «القوائم».
- **The footer:** rows (four at most), each split as chosen (one part, two, wide then narrow and
  more) with its ground and spacing. Each part holds items dragged between parts: the logo and line,
  the site's links, contact, accounts, opening hours, words, a button, **a place on Google Maps** (paste
  its share link or its «Embed a map» code; a short link is followed once, to draw where it leads),
  **pictures**, each with its link, and **licences**: each its name, number, mark and where to check it. The contact details and the
  hours are written in place (the same as in the site's and local business settings); an empty item
  is flagged and not shown. On phones the parts stack, and any of them can be hidden there.
- **The fonts and the corners.**

**The offices** (ten at most) are written in the site's settings («إعدادات الموقع»): each its name and
its place on Google Maps (paste its share link), its address and phone when you like, put in order by
dragging. They show with the contact details in the footer and on the contact page, and pressing one
opens its place on the map.

Until a colour is chosen, it is the project's own: what `pnpm brand` writes in the code.

## Posts: blocks, never HTML

A post's body is a list of blocks the editor fills and the site draws: a heading (three
sizes), a paragraph, a list (bullets or numbers), a quote, an image from the library, a video
(YouTube or Vimeo only), a button, a divider, and questions and answers. HTML is never stored, so
no script reaches the site through its content.

Paragraphs, lists, quotes and answers may carry `**bold**`, `*italic*` and `[a link](/contact)`;
the editor's buttons put them around the selected words. A link is a path on the site,
`https://`, `mailto:` or `tel:`; anything else (`javascript:`) stays text.

The API checks every block (`validateBlocks`), and each problem comes back as
`CMS_BLOCK_INVALID` with its field (`blocks.3.text`) and reason, shown under that field.

## Publishing

| State     | Meaning                                                                         |
| --------- | ------------------------------------------------------------------------------- |
| Draft     | only the team sees it                                                           |
| Scheduled | published at a time still ahead: it appears by itself when due, no job involved |
| Published | everyone sees it                                                                |
| Archived  | taken down, kept                                                                |

- **Publishing is its own permission** (`cms-pages:publish`, `cms-posts:publish`): writers draft,
  editors decide what goes public.
- **The calendar** («تقويم النشر»): the pages and posts that went out and those scheduled, day by day in
  Riyadh's time. Whoever may publish drags a scheduled one, or a draft post, onto its day and confirms the hour.
  On a phone it is a list of days.
- **Every save keeps the version before it** (the last 30), any of them restorable.
- **Nobody's change is lost:** a save sends the version it was opened at; if someone saved in
  between, it is refused (`CMS_EDIT_CONFLICT`) and the editor offers to open it again.
- **Preview:** a signed link shows the draft on the site as it will look, for an hour, kept out of
  search engines.

### Correct the words of a live site

The first set-up (`db:seed`) never touches a page that is there. When words are to change on many pages,
write them in `apps/api/prisma/content/changes.json`: the page or the post, what it said, and what it
says now (with `field`, in that field alone). Then:

```bash
pnpm db:texts                  # what would change, saving nothing
pnpm db:texts --save           # changes it
pnpm db:texts --set example    # one set by its key: one that waits is made only so
```

Only what still says the old words changes, so what your team edited in the admin stays, and each page is
kept as it was in its history, to go back to. It writes to the database in
`DATABASE_URL`; on the server it runs in the `seed` container:
`docker compose -f deploy/compose.yml run --rm seed node_modules/.bin/tsx prisma/update-texts.ts --save`.

## Addresses and languages

| What               | Its address                                |
| ------------------ | ------------------------------------------ |
| A page             | `/<slug>`, in English `/en/<slug>`         |
| A page in a folder | `/<folder>/<slug>`                         |
| A post             | `/blog/<slug>`                             |
| A category, a tag  | `/blog/category/<slug>`, `/blog/tag/<tag>` |
| Search, contact    | `/search`, `/contact`                      |
| The site's people  | `/whatsapp`, `/call`, `/email`             |

- **Slugs are made from titles**, in Arabic as typed (`من-نحن`), without tashkeel or tatweel,
  numbered when taken (`news-2`). The site's own addresses (`blog`, `contact`, `search`…) are
  reserved.
- **Changing a published page's slug breaks no link:** its old address redirects (301) by itself.
- **Pages in a folder:** write «المجلد» in the page's settings (`services`) and it is at
  `/services/<slug>`; the folder's own page is an ordinary one with the slug `services`. A slug stays the
  page's own in its language, so when a page leaves a folder or enters one, its address before
  redirects (301) and every link to it still opens it. The API gives each page and post its `path`: link
  to that, and never put an address together yourself.
- **A previous site's pages** go in «التحويلات» (redirects: `/about-us.html` → `/من-نحن`); an address
  pasted whole is kept as its path.
- **Addresses asked for in vain:** a button on the redirects page opens what visitors asked for and did
  not find, the most asked for first, with the page that led them there. «حوّله» starts a redirect from
  that address, so only where it leads is left to choose. Nothing is kept about who asked, what robots
  try (`/wp-login.php` and the like) is not counted, an address nobody asks for in 90 days is forgotten
  (the nightly `prune-missing-paths` job), and the list never holds more than two thousand.
- **Translations:** an English page is linked to its Arabic original, so the language switch
  leads to it, with `hreflang` tags on the page and in the sitemap.
- **Settings** (the site's name, line, description, address) are in Arabic and English; an empty
  English one falls back to Arabic. Each language has its own menus.

## Search

- **In the editor:** a score for each page that changes as it is written, how Google and a WhatsApp
  message will show it, what it lacks, and a switch that keeps it out of search engines.
- **The search page** («الظهور في البحث»): one page or post at a time, improved as its score and previews
  change, and the whole site's health, the weakest first, with what each lacks.
- **Indexing:** every page search engines may show lets Google show its picture large and its words
  whole (`max-image-preview:large`), and the sitemap lists each page's pictures (a film by its still)
  for image search, with both languages.
- **IndexNow:** each page published, changed or removed is announced at once to Bing and other
  engines, in the background. Its key is made once and answered at `/indexnow.txt`. Nothing is sent
  for a site on `localhost` or without HTTPS, and it can be turned off. Google does not take it: it
  reads the sitemap.
- **AI assistants:** ChatGPT and others read in `/llms.txt` what the site is: its name and description,
  each published page with its line (a folder's pages under its name), and how to reach you. It is written
  by itself from what you publish, in English when the site has pages in it, else in Arabic. It is not
  there while the site is hidden from search or closed to AI robots, and a page kept out of search is
  not named in it.
- **A local business:** for a restaurant, a store or any business people visit: opening hours, the
  point on the map (a Google Maps link pasted), the city and the price range, told as structured data.
- **For the whole site:** the shape of titles in results, what the business is (schema.org data, with
  questions, articles and breadcrumbs), hidden before a launch, AI training robots asked to stay out,
  and ownership codes for Google, Bing, Meta and Pinterest.

## Measuring, and the visitor's consent

«القياس والخصوصية» (measuring and privacy) in the settings connects the site to the platforms that
measure and advertise: Google (Analytics, Tag Manager, Google Ads), Meta, Snapchat, TikTok, X, LinkedIn
and Microsoft Clarity.

- **Write the code, or paste the whole snippet** as the platform gives it: the code is read out of it,
  and no outside script enters the site.
- **The visitor's consent first.** One of three is chosen:

| Choice                  | What the visitor sees                 | When the platforms run                |
| ----------------------- | ------------------------------------- | ------------------------------------- |
| Once they agree (usual) | a bar that asks: agree, or don't      | from the moment they agree            |
| From the start, told so | a bar that says so, with a button off | from the first page, until turned off |
| Neither asked nor told  | nothing                               | always                                |

- **The bar** says your words in Arabic and English, or the ready ones, with a link to the privacy
  policy. It is not shown while no platform is connected. Whoever changes their mind finds «privacy
  settings» at the foot of every page.
- **What the platforms are told:** each page opened, a search on the site, a press on WhatsApp or the
  phone, and a message that arrived from any form on the site. Each platform hears it by its own name, and a
  message by its number, so it is counted once. In Tag Manager they are events ready for triggers:
  `search`, `contact` and `lead`.
- **Never measured:** previews of drafts, the admin, and the site while it is closed.

Asking first, the default, is the safest under the Saudi Personal Data Protection Law. What the
privacy policy says of the platforms you connect stays yours to write: the ready page is a start.

In the code, `site.tracking` is what was chosen, and `AnalyticsTags` writes the platforms' tags as one
script that waits for the consent. To tell the platforms of something on a page of your own, `useTell`
of `apps/site/app/lib/moments.ts`:

```tsx
// When the page opens, or when the visitor agrees while on it, once for each number.
useTell(booking ? 'lead' : null, { id: booking?.id, method: 'booking' });
```

All the rules (consent, the tags, each platform's names) are in
[`@rawasi/marketing`](https://github.com/rawasijs/rawasi/tree/main/packages/marketing#readme).

## Media

JPEG, PNG, WebP and GIF images, and PDFs, up to `MEDIA_MAX_MB` (10 by default), and MP4 and WebM films
up to `FILM_MAX_MB` (50). A film is uploaded with its first moment as a picture (the browser takes it),
shown until it plays and to those who asked their device for less motion. Best for a site: 5 to 15
seconds, no sound, under 8 MB. Each picture or film in a section has **a point that stays in view**
however a screen crops it. The type is read
from the file's bytes, never its name. An SVG is written again as a drawing alone (`cleanSvg` of
`@rawasi/server`): no script, event, link or outside address is left in it. Image sizes are read
on upload (phone photos' rotation included), so pages do not jump when images arrive. A file the
site shows (in a block, as a cover, the logo, or in the footer) is never deleted.

| Variable         | Value                                                                        |
| ---------------- | ---------------------------------------------------------------------------- |
| `STORAGE_DRIVER` | `local` (`STORAGE_DIR`; `/app/storage` in Docker, on a volume) or `s3`       |
| `S3_*`           | with `s3`: `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT` for R2 or MinIO, the keys |
| `MEDIA_BASE_URL` | where files are read from: the API's `/api/v1/site/media`, or a CDN          |
| `SITE_URL`       | the public site's address: previews and «view on the site» open there        |
| `SITE_API_KEY`   | a key the site and the API share: the API tells visitors apart by it         |

## Messages: the contact form and the pages' own

Visitors' messages are kept in «رسائل الموقع» (messages) and emailed in the background to the site's
address from the settings. They come from the contact page, and from any page with a request form on it:
the message says which page it came from, and the list is filtered by page. With
[follow-ups](../follow-ups/) each message has someone it belongs to, a day they go back to it, and the
team's notes on it.

An email or a mobile to answer on is required; the mobile is a Saudi one, or any country's with its
code (`+971…`). The form works without script in the browser; with it, the answer comes in place and no
other page opens. A hidden field only robots fill makes a message be dropped. A visitor may send 10
messages a minute.

### Forms you build yourself

«النماذج» (forms) under «الموقع» is for what a name and a mobile are not enough for: a repair, an
appointment, a job application. A new form starts with a name, a mobile and a message, and then:

- **The questions**, in Arabic and English, dragged into order: a line, a long text, a mobile, an email,
  a drop-down, one or many choices, a number, a date, and a consent that opens the privacy page. Each is
  required or may be left, and has a line under it, an example inside it and a width. One of them has to
  require an email or a mobile: nobody could be answered otherwise.
- **What the visitor reads** once it is sent, and the button's words.
- **Who is emailed** each answer: the form's own addresses, or the site's when there are none.

Put it on any page with a request form section (its «النموذج» field), or on the contact page from «خيارات
الموقع». A change of it shows at once wherever it stands. Answers arrive in «رسائل الموقع», each under
its question, and the list is filtered by form. A form is not deleted while a page shows it, and its own
page says where it is; the messages of one that is deleted stay.

The site's server speaks to the API for its visitors, and says whose each request is with a key the
two share: `SITE_API_KEY`, the same value on both. Without it all the site's visitors share one
limit, so in production the API does not start without it.

## Visits

The admin's home page shows the site's visits day by day, against the period before (for those with
`cms-pages:view`). The browser tells the site's server of each page (`POST /visit`), so a visitor is
counted even when a CDN answered the page. Two counts a day are kept, visits and pages: no cookie, no
address, nothing about the visitor. Known robots are not counted. It is a quick gauge that waits for no
consent, since it knows nobody, and does not replace
[a tool that measures](#measuring-and-the-visitors-consent).

## Permissions

`cms-pages` and `cms-posts` (view, create, update, delete, publish); `cms-categories`,
`cms-media`, `cms-shared-sections`, `cms-forms` and `cms-redirects` (view, create, update, delete); `cms-menus`, `cms-look`, `cms-options`, `cms-words`, `cms-seo`,
`cms-tracking` and `cms-settings`
(view, update); `cms-messages` (view, update, delete). Given in roles like any other. The public
site's routes (`/api/v1/site`) need no sign-in and show only what is published.

## Change the design

The public site is a simple design to start from: its components are in
`apps/site/app/components` (header, footer, post card, the sections in `sections/`), all Tailwind classes and the
colours of `packages/tokens`. Change them freely: the data comes from the API as it is, and the
site's words, in both languages, are in `packages/strings/src/site.ts`, and your team changes them in
[«كلمات الموقع»](#the-sites-own-words).

## Other kinds of content

Services, projects or a team are ordinary modules: `pnpm rawasi make:module services --fields
"…"`, their admin screens with `make:page`, then a route in `apps/site` that reads them. What text
and pictures can say is a page with blocks.
