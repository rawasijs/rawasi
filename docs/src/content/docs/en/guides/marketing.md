---
title: Marketing
description: Campaign pages and their links, where each request came from, what it cost, and telling the ad platforms what came of it.
---

A project made with marketing (the `marketing` feature, which needs the content, `cms`: on by default,
or added later with `pnpm rawasi add marketing`) answers three questions: where your customers come
from, what each request cost, and what came back of it. The admin has a «التسويق» group: the results,
the campaigns' pages and the ad spend.

## From the advert to the request

1. **A page for the campaign:** «صفحات الحملات», then a template (a service, an offer for a while, an
   event, registering interest, a page for a QR code, or an empty one). It is edited in the same page
   builder, then published.
2. **A link for each place it is shared in:** the campaign's page gives a Snapchat link, a Google Ads
   link, an influencer's link and a QR code to print. Each carries the campaign's name and the place.
3. **The request says where it came from:** every message from any form of the site shows its channel,
   campaign, advert and the first page they opened, and «رسائل الموقع» is filtered by channel.
4. **The results:** visits, presses on WhatsApp or the phone, and requests, by channel and by
   campaign, beside the same days before.
5. **The spend:** what you paid in each channel and campaign, so the report says what a request cost
   and what came back for each riyal.

`pnpm db:demo` fills all of it with two months of made-up campaigns, to see it before you start.

## What is counted

| The figure        | What it means                                                                    |
| ----------------- | -------------------------------------------------------------------------------- |
| Visits            | whoever opened the site, once a visit                                            |
| Contact presses   | whoever pressed WhatsApp or the phone, once a visit on each page                 |
| Requests          | messages from the site's forms, and what your project adds                       |
| Share who asked   | requests out of every hundred visits                                             |
| Payments          | what your project says (see [your own records](#your-own-records-in-the-report)) |
| Cost of a request | what was spent on the channel or campaign, over its requests                     |
| Return per riyal  | what was collected, over what was spent                                          |

What was spent over some days is spread across them: a week's report of a month's campaign takes that
week's share. A campaign is one however its name is written: «Summer Sale» in the spend and
`summer-sale` in the link are the same campaign.

## Privacy

- **Counting knows nobody:** visits and presses are numbers per day, channel and campaign, with no
  cookie, no address and no click id, so they are counted of every visitor.
- **A request keeps what its visitor allows:** the channel, the campaign and the page always. The
  platforms' ids (what they match a request to an advert by) are kept only of who may be measured, by
  your choice in [«القياس والخصوصية»](../cms/#measuring-and-the-visitors-consent), and forgotten after 180 days.
- **The platforms never hear of who did not agree:** only your own webhook is told of their request,
  and it is sent nobody's ids.

## Connecting the ad platforms

«ربط منصات الإعلان» in the settings tells a platform from the server, even when the visitor closed the
page or their browser blocked the tags, so your adverts go to people like your real customers.

| Platform           | What it needs                                        | What it is told               |
| ------------------ | ---------------------------------------------------- | ----------------------------- |
| Meta               | an access token from Events Manager                  | requests and payments         |
| TikTok             | an access token from Events Manager                  | requests and payments         |
| Snapchat           | an access token from Ads Manager                     | requests and payments         |
| Google Analytics 4 | a Measurement Protocol secret                        | payments only                 |
| A webhook          | an `https` address, and a signing secret if you like | everything, as it is, in JSON |

The platform's own id (the pixel) is the one written in «القياس والخصوصية». Then:

- **«أرسل تجربة»** sends one event and shows the platform's answer as it came. Meta and TikTok need a test
  code for it, or the try would be counted as a real request (`MARKETING_TEST_CODE_NEEDED`).
- **Nothing is counted twice:** the browser and the server tell of a request by the same number, and the
  platform counts it once.
- **What did not arrive is tried again:** six times, further apart each time; then «سجل الإبلاغ» says why,
  the home page says so too, and a button sends again what failed in the last 7 days.
- **Secrets are sealed** with `ENCRYPTION_KEYS` and never come back from the API. Names, mobiles and
  emails reach the platforms hashed, as they ask.

A webhook is signed in `x-webhook-signature`; check it with `verifySignature` of
[`@rawasi/webhooks`](https://github.com/rawasijs/rawasi/tree/main/packages/webhooks#readme):

```json
{
  "event": "lead",
  "test": false,
  "id": "6f0d…",
  "happenedAt": "2027-01-12T09:30:00.000Z",
  "name": "سارة العتيبي",
  "phone": "+966551234567",
  "channel": "snapchat",
  "utmCampaign": "عرض-الصيف",
  "details": { "message": "متى أقدر أستلم الطلب؟", "page": "خصم الافتتاح" }
}
```

## Your own records in the report

A booking, an order, a payment: any record of your project joins the report and reaches the platforms
in three steps.

**1. Say that it happened**, after its transaction commits, never inside it. This never throws, so a
booking is never held up by marketing:

```ts
import { MARKETING, type IMarketing } from '../marketing/conversions/interfaces/marketing.interface';

constructor(@Inject(MARKETING) private readonly marketing: IMarketing) {}

// A booking from the site: `source` from its form, `visitor` whose request it was.
await this.marketing.happened({
  event: 'lead',
  entityType: 'bookings',
  entityId: booking.id,
  reference: booking.number,
  source: dto.source,
  visitor,
});

// Paid. Where did it come from? Where its booking did.
await this.marketing.happened({
  event: 'purchase',
  entityType: 'payments',
  entityId: payment.id,
  value: payment.amount, // in halalas
  from: booking.id,
});

// The booking was cancelled: out of the report.
await this.marketing.undone('lead', booking.id);
```

**2. Say whose the record is**, with a line in `SUBJECTS` in
`modules/marketing/conversions/subjects.ts`: the name and the mobile are read from your record when a
platform is told, so they are not kept twice.

**3. Put `<SourceField />` in your form** if it is on the site
(`apps/site/app/components/SourceField.tsx`): a hidden field that says where the visitor came from, and
works without script too.

## Permissions

| Key                                  | Opens                                                              |
| ------------------------------------ | ------------------------------------------------------------------ |
| `marketing:view`                     | the results                                                        |
| `marketing-connections:view`         | the connections and how they stand, the deliveries' log            |
| `marketing-connections:update`       | connecting, trying and sending again (people only)                 |
| `marketing-spends:view` / `create` … | the ad spend                                                       |
| `cms-pages:*`                        | the campaigns' pages: pages of the site, by the site's permissions |

## Routes

```text
GET    /api/v1/marketing/report                       the total, before it, the channels, day by day (from, to)
GET    /api/v1/marketing/campaigns                    campaigns and their channels (from, to, channel, search)
GET    /api/v1/marketing/campaigns/lookup             the campaigns' names, to pick from
GET    /api/v1/marketing/pages                        campaign pages, each with its figures (days, state)
GET    /api/v1/marketing/pages/templates              the templates
POST   /api/v1/marketing/pages                        { template, title, campaign, audience }: a draft from one
GET    /api/v1/marketing/pages/:id/report             what a page brought, and from where
POST   /api/v1/marketing/pages/:id/duplicate          a copy for another audience
DELETE /api/v1/marketing/pages/:id                    back among the site's pages (nothing is deleted)
GET    /api/v1/marketing/spends                       the spend, with adding, changing and deleting it
GET    /api/v1/marketing/connections                  the platforms, and how each stands
PUT    /api/v1/marketing/connections/:provider        { enabled, secret, testCode, url }
POST   /api/v1/marketing/connections/:provider/test   a try
POST   /api/v1/marketing/connections/:provider/retry  send again what did not arrive
GET    /api/v1/marketing/deliveries                   the deliveries' log (provider, status)
```

**A template of your own** is an entry in `PAGE_TEMPLATES` in `modules/marketing/pages/templates.ts`: its
name, whom it is for and its sections in Arabic and English. It shows with the others, with a sketch of
its shape.

The rules themselves (channels, consent, campaign links, what each platform is sent) are in
[`@rawasi/marketing`](https://github.com/rawasijs/rawasi/tree/main/packages/marketing#readme).
