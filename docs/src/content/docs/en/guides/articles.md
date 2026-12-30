---
title: Articles that write themselves
description: On the days you pick, the AI model drafts a post from the site's pages, a link or your topics; the API checks it, and a person publishes it.
---

A project with the `articles` feature (on by default, or `pnpm rawasi add articles`; it needs `cms`) writes
drafts for the site's blog. Until you pick its days it writes nothing by itself.

## Setting it up

Everything is under «الموقع» → «المقالات الآلية» (`/cms/articles`).

1. Choose [the AI model](/rawasi/en/guides/ai-model/), if none is chosen yet.
2. «المصادر»: say where ideas come from, one or more of these:
   - **Pages of your site** you pick (your services, your products): an article about each.
   - **A link** on the open web: an RSS or Atom feed, a page that lists others, or one page.
   - **A list of topics**, one a line.
3. «الخطة والتعليمات»: the days and the hour, how many a day (three at most), the language (with an English
   translation, if you want one), the length, your instructions, the words it must never use, the category,
   the tags and the author.
4. Press «اكتب مقالة الآن» to see the first one.

The sources take turns. **An idea is written of once**: a page, an address or a topic already used is never
taken again, nor one whose title says what a post of yours says.

## Who publishes

| Mode                | What happens                                                                        |
| ------------------- | ----------------------------------------------------------------------------------- |
| «أنا أوافق» (usual) | every article waits, and whoever may publish posts is told in the bell and by email |
| «تُنشر وحدها»        | one that passed every check is published; any other waits, with what was found      |

One you asked to be written again always waits, in either mode. On its page you publish it, edit it in the
posts' editor, ask for it again with a note, or reject it.

## What the API checks

The model does not judge its own work. The API checks each article, tells the model once what to correct,
and keeps whatever is still wrong beside the article:

- a figure (a price, a date, a percentage) that is in nothing it was given;
- sentences copied from the source, or an article like one you have;
- the words you ruled out;
- too short, no link to your pages, a weak title or description for search engines;
- a translation that was not finished.

## Text from outside is not trusted

A page you link to may say anything, even "ignore your instructions". What holds it:

- **The model can do one thing**: hand over an article. It has no tool that reads a setting, sends, or
  publishes.
- The outside text reaches it as data, and its instructions say that nothing in the data is an instruction.
- **Links** are kept only when they lead to the pages of yours it was given; any other becomes plain words.
  The API itself adds the one link to the source, at the end.
- Pages are read over `https` from public addresses only, never from your own network, with a limit on
  their size and time.

This does not make a bad source good. A false claim or a wrong price in a source counts as something the
model was given, so **the checks do not catch it**, and a source may still colour how an article is worded. Add only sources you
trust, and keep «أنا أوافق» on while you use links.

## Limits

An article costs from the month's limit for «المقالات الآلية» in
[«استهلاك الذكاء الاصطناعي»](/rawasi/en/guides/ai-model/): 75 riyals until you change it. When it is reached,
or no model is chosen, the writing stops and those who set the plan are told once a day. No more than 15 are
asked for in a day, those written again included.

## Permissions

| Key                                          | What it opens                       |
| -------------------------------------------- | ----------------------------------- |
| `cms-articles:view`                          | the articles, the plan, the sources |
| `cms-articles:update` (people only)          | changing the plan and the sources   |
| `cms-articles:write` (people only)           | asking for one, or for it again     |
| `cms-articles:view` with `cms-posts:publish` | publishing or rejecting one         |

## Routes

```text
GET    /api/v1/cms/articles                 ?search=&state=waiting|writing|published|rejected|failed
GET    /api/v1/cms/articles/:id
POST   /api/v1/cms/articles/write           { topic? }
POST   /api/v1/cms/articles/:id/rewrite     { note? }
POST   /api/v1/cms/articles/:id/publish
POST   /api/v1/cms/articles/:id/reject
GET    /api/v1/cms/articles/plan
PUT    /api/v1/cms/articles/plan
GET    /api/v1/cms/articles/sources
POST   /api/v1/cms/articles/sources         { kind: 'link' | 'topics', name, url | topics }
PATCH  /api/v1/cms/articles/sources/:id
DELETE /api/v1/cms/articles/sources/:id
POST   /api/v1/cms/articles/sources/:id/read
```

The `plan-articles` job runs every hour, `write-article` writes one, and `read-article-source` reads a source
when it is added or changed.
