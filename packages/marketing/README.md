# @rawasi/marketing

What adverts bring, measured with the visitor's consent: the channel a visit came by, the platforms'
tags in one script that waits for a yes, campaign links, and telling Meta, TikTok, Snapchat, Google
Analytics or a webhook, from the server, of what came of it.

```bash
pnpm add @rawasi/marketing
```

## Where a visitor came from

```ts
import { attributionOf, browserSignals, rememberSource, sentSource } from '@rawasi/marketing';

// In the browser, on every page: the last advert or site that brought them, kept for the tab, and for
// ninety days only where they agreed to be measured.
const source = rememberSource({
  pathname: location.pathname,
  search: location.search,
  hostname: location.hostname,
  referrer: document.referrer,
  cookies: document.cookie,
  mode: 'ask',
  now: new Date(),
  stores: () => ({ tab: sessionStorage, browser: localStorage }),
});

// On the site's server, sent to the API beside what they wrote.
const sent = { ...source, ...browserSignals(request.headers.get('cookie')) };

// In the API: read without trusting it (what is wrong in it is left out, never a reason to refuse the
// message), the channel worked out (`snapchat`, `google_ads`, `referral`, …), and the platforms' ids
// kept only where the visitor may be measured.
const attribution = attributionOf(sentSource(dto.source), 'ask', { ip, userAgent });
```

`countedSource(source)` is what may be counted of anyone: the advert's own words and whose click it
was, never the click's id. `inheritedAttribution(own, earlier)` keeps someone an advert's when they
come back straight to the address, or pay days later through a gateway that says nothing of it. `CHANNEL_LABELS` names each channel in Arabic and English.

## Consent, and the tags

`mode` is how the site asks: `ask` waits for a yes, `notice` measures until a no, `off` asks nothing.

```ts
import { consentCookie, hasTags, tagsScript, tellTags } from '@rawasi/marketing';

// One inline script for the page's head: nothing is loaded before the visitor may be measured. The
// browser decides by its cookie, so a page kept by a CDN is the same for everyone.
const script = tagsScript({ ga4: 'G-AB12CD34EF', metaPixel: '123456789012345' }, 'ask');

// The bar's «yes»: remembered half a year, and the tags start at once.
document.cookie = consentCookie('granted');
window.startTags?.(true);

// What happened, to every platform that runs on the page, each in its own words.
tellTags(window, codes, 'contact', { method: 'whatsapp' });
tellTags(window, codes, 'lead', { id: message.id });
```

Google Analytics, Google Ads and Tag Manager, Meta, TikTok, Snapchat, X, LinkedIn and Microsoft
Clarity. `TAG_CODES` holds each code's shape: check it where the owner saves it; `tagCodeIn(key,
pasted)` reads it out of the platform's whole snippet, which is what they are given. The moments are
`view`, `search`, `contact`, `start`, `lead` and `application`; `momentKey` says which are told once.

## Telling the platforms from the server

A browser may block the tags, or close before they answer. The server tells the same moment by the
same number, and each platform counts it once.

```ts
import { mayTell, sendConversion } from '@rawasi/marketing/server';

// From a background job, a delivery per platform:
if (mayTell('meta', conversion)) {
  const result = await sendConversion('meta', conversion, {
    id: '123456789012345', // the pixel; the address, for a webhook
    secret: accessToken,
    testCode: null,
    test: false,
    now: new Date(),
  });
  if (!result.sent && result.again) throw new Error(result.problem); // the job tries again later
}
```

`meta`, `tiktok`, `snapchat`, `ga4` (payments) and `webhook` (the project's own tools: the record as
JSON, signed as in [@rawasi/webhooks](https://www.npmjs.com/package/@rawasi/webhooks), in
`x-webhook-signature`). An ad platform is told only of a visitor who may be measured; names, mobiles
and emails go hashed, as each asks. Amounts are halalas, sent as riyals.

## A campaign's links

```ts
import { campaignLink } from '@rawasi/marketing';

campaignLink('https://example.sa/offer', 'snapchat', 'عرض الصيف');
// https://example.sa/offer?utm_source=snapchat&utm_medium=paid_social&utm_campaign=…
```

One for each place it is shared in: `CAMPAIGN_LINKS` (Snapchat, TikTok, Instagram, X, Google,
WhatsApp, an influencer, print). `campaignKey(name)` joins what a campaign cost to what it brought:
«Summer Sale» as someone typed it and `summer-sale` as the link says it are one. `campaignName(word)`
is what a link said as people read it, for a screen.

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
