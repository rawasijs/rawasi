import { runInNewContext } from 'node:vm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  campaignKey,
  campaignLink,
  campaignName,
  campaignWord,
  CAMPAIGN_LINK_KEYS,
  channelOf,
  hasTags,
  momentKey,
  sourceIn,
  TAG_CODES,
  tagCodeIn,
  tagsScript,
  tellPage,
  tellTags,
  type TagCode,
  type TagCodes,
  type TagsPage,
  type TagsStarter,
} from '../index';

const codes: TagCodes = Object.fromEntries(
  Object.entries(TAG_CODES).map(([key, { example }]) => [key, example]),
);

/** A page a script runs on: what it loads, and what it leaves on `window`. */
type Page = TagsPage & TagsStarter & Record<string, unknown>;
let page: Page;
let loaded: string[];
const run = (script: string, cookie = '') => {
  runInNewContext(script, {
    window: page,
    document: {
      cookie,
      createElement: () => ({}),
      head: { appendChild: (s: { src: string }) => loaded.push(new URL(s.src).hostname) },
    },
  });
};
const calls = (list: unknown) => Array.from(list as ArrayLike<unknown>[], (a) => Array.from(a));
const queue = (name: string) =>
  calls((page[name] as { queue?: unknown; q?: unknown }).queue ?? (page[name] as { q: unknown }).q);

beforeEach(() => {
  page = {};
  loaded = [];
});

describe('the platforms’ codes', () => {
  it('are of a shape that can be nothing but a code', () => {
    for (const { shape, example } of Object.values(TAG_CODES)) {
      expect(example).toMatch(shape);
      expect(`${example}');alert(1);('`).not.toMatch(shape);
    }
  });

  it('measure only with a tag among them', () => {
    expect(hasTags({})).toBe(false);
    expect(hasTags({ clarity: 'abcdefghij' })).toBe(true);
    // A label without its account counts nothing.
    expect(hasTags({ googleAdsLead: 'leadLabel1' })).toBe(false);
  });

  it('are read out of what each platform gives to paste', () => {
    const adsEvent = `<script>gtag('event', 'conversion', {'send_to': 'AW-12345678901/aBc-DeF_12gH'});</script>`;
    const pasted: Record<TagCode, [snippet: string, code: string]> = {
      ga4: [
        `<script async src="https://www.googletagmanager.com/gtag/js?id=G-AB12CD34EF"></script>`,
        'G-AB12CD34EF',
      ],
      gtm: [`(window,document,'script','dataLayer','GTM-AB12CD3');</script>`, 'GTM-AB12CD3'],
      googleAds: [`gtag('config', 'AW-12345678901');`, 'AW-12345678901'],
      googleAdsLead: [adsEvent, 'aBc-DeF_12gH'],
      googleAdsContact: [adsEvent, 'aBc-DeF_12gH'],
      googleAdsApplication: [adsEvent, 'aBc-DeF_12gH'],
      metaPixel: [`n.version='2.0'; fbq('init', '123456789012345');`, '123456789012345'],
      tiktokPixel: [`ttq.load('C4ABCDEF1234567890'); ttq.page();`, 'C4ABCDEF1234567890'],
      snapPixel: [
        `snaptr('init', '0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0', { user_email: '' });`,
        '0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0',
      ],
      xPixel: [`s.version='1.1'; twq('config','o1abc');`, 'o1abc'],
      xLead: [`twq('event', 'tw-o1abc-o1def', { value: null });`, 'tw-o1abc-o1def'],
      xApplication: [`twq('event', 'tw-o1abc-o1def', {});`, 'tw-o1abc-o1def'],
      linkedin: [`_linkedin_partner_id = "1234567"; window._linkedin_data…`, '1234567'],
      linkedinLead: [`window.lintrk('track', { conversion_id: 12345678 });`, '12345678'],
      linkedinApplication: [`lintrk('track', { conversion_id: 12345678 });`, '12345678'],
      clarity: [
        `t.src="https://www.clarity.ms/tag/"+i;})(window, document, "clarity", "script", "ab1cd2ef3g");`,
        'ab1cd2ef3g',
      ],
    };
    for (const [key, [snippet, code]] of Object.entries(pasted) as [TagCode, [string, string]][]) {
      expect(tagCodeIn(key, snippet), key).toBe(code);
      expect(code, key).toMatch(TAG_CODES[key].shape);
      expect(tagCodeIn(key, ` ${TAG_CODES[key].example}\n`), key).toBe(TAG_CODES[key].example);
    }
    // What is no code is left as it was written, to be refused by its shape.
    expect(tagCodeIn('metaPixel', ' my pixel ')).toBe('my pixel');
  });
});

describe('the script of the tags', () => {
  it('is nothing when nothing sound is connected', () => {
    expect(tagsScript({}, 'off')).toBe('');
    expect(tagsScript({ googleAdsLead: 'leadLabel1' }, 'off')).toBe('');
    expect(tagsScript({ metaPixel: "1');alert(1);('" }, 'off')).toBe('');
    expect(tagsScript({ unknown: 'x' } as TagCodes, 'off')).toBe('');
  });

  it('loads nothing before a yes, then all of them, once', () => {
    run(tagsScript(codes, 'ask'));
    expect(loaded).toEqual([]);
    expect(page.fbq).toBeUndefined();
    page.startTags?.(true);
    page.startTags?.(true);
    expect(loaded.sort()).toEqual([
      'analytics.tiktok.com',
      'connect.facebook.net',
      'sc-static.net',
      'snap.licdn.com',
      'static.ads-twitter.com',
      'www.clarity.ms',
      'www.googletagmanager.com',
      'www.googletagmanager.com',
    ]);
    // Google is told of the agreement before anything else.
    expect(calls(page.dataLayer)[0]).toMatchObject([
      'consent',
      'default',
      { ad_storage: 'granted' },
    ]);
    expect(queue('fbq')).toEqual([
      ['init', codes.metaPixel],
      ['track', 'PageView'],
    ]);
  });

  it('starts with the page for whoever agreed before, or where a notice is enough', () => {
    const one = { metaPixel: codes.metaPixel };
    const starts = (mode: 'ask' | 'notice' | 'off', cookie: string) => {
      page = {};
      loaded = [];
      run(tagsScript(one, mode), cookie);
      return loaded.length > 0;
    };
    expect(starts('ask', 'consent=granted')).toBe(true);
    expect(starts('ask', 'consent=denied')).toBe(false);
    expect(starts('notice', '')).toBe(true);
    expect(starts('notice', 'a=1; consent=denied')).toBe(false);
    expect(starts('off', 'consent=denied')).toBe(true);
  });
});

describe('what happens on a page', () => {
  it('is told to each in its own words, a request by its number', () => {
    run(tagsScript(codes, 'off'));
    const [layer, meta] = [(page.dataLayer as unknown[]).length, queue('fbq').length];
    tellTags(page, codes, 'lead', { id: 'M-7K2M9Q' });
    const google = (page.dataLayer as unknown[]).slice(layer);
    expect(google[0]).toEqual({ event: 'lead', id: 'M-7K2M9Q' });
    expect(calls(google.slice(1))).toEqual([
      ['event', 'generate_lead', { reference: 'M-7K2M9Q' }],
      [
        'event',
        'conversion',
        {
          send_to: `${codes.googleAds}/${codes.googleAdsLead}`,
          transaction_id: 'M-7K2M9Q',
          transport_type: 'beacon',
        },
      ],
    ]);
    expect(queue('fbq').slice(meta)).toEqual([['track', 'Lead', {}, { eventID: 'M-7K2M9Q' }]]);
    expect(Array.from(page.ttq as unknown as unknown[]).at(-1)).toEqual([
      'track',
      'Lead',
      {},
      { event_id: 'M-7K2M9Q' },
    ]);
    expect(queue('snaptr').at(-1)).toEqual(['track', 'SIGN_UP', { client_dedup_id: 'M-7K2M9Q' }]);
    expect(queue('twq').at(-1)).toEqual(['event', codes.xLead, { conversion_id: 'M-7K2M9Q' }]);
    expect(queue('lintrk')).toEqual([['track', { conversion_id: Number(codes.linkedinLead) }]]);
    expect(queue('clarity').at(-1)).toEqual(['event', 'lead']);
  });

  it('says what is looked at, and how someone reached out', () => {
    run(tagsScript(codes, 'off'));
    tellTags(page, codes, 'view', { id: 'p-1', name: 'باقة', kind: 'service' });
    expect(queue('fbq').at(-1)).toEqual([
      'track',
      'ViewContent',
      { content_ids: ['p-1'], content_name: 'باقة', content_category: 'service' },
    ]);
    tellTags(page, codes, 'contact', { method: 'whatsapp' });
    expect(calls(page.dataLayer).at(-1)).toMatchObject([
      'event',
      'conversion',
      { send_to: `${codes.googleAds}/${codes.googleAdsContact}` },
    ]);
    tellPage(page);
    expect(queue('snaptr').at(-1)).toEqual(['track', 'PAGE_VIEW']);
  });

  it('is told to nobody where nothing runs', () => {
    expect(() => tellTags({}, codes, 'lead', { id: 'M-1' })).not.toThrow();
    expect(() => tellPage({})).not.toThrow();
  });

  it('is told once where it has a number', () => {
    expect(momentKey('lead', { id: 'M-1' })).toBe('told:lead:M-1');
    expect(momentKey('start')).toBe('told:start');
    expect(momentKey('contact', { method: 'phone' })).toBeNull();
  });
});

describe('a campaign’s links', () => {
  it('say where each is shared, in words the channels are known by', () => {
    const link = campaignLink('https://example.sa/offer?ref=1', 'snapchat', ' عرض الصيف ');
    expect(new URL(link).searchParams.get('ref')).toBe('1');
    expect(sourceIn(new URL(link).search)).toEqual({
      utmSource: 'snapchat',
      utmMedium: 'paid_social',
      utmCampaign: 'عرض-الصيف',
    });
    expect(campaignWord('  ')).toBe('');
    expect(campaignLink('https://example.sa/offer', 'x', '')).not.toContain('utm_campaign');
    const channel = (key: (typeof CAMPAIGN_LINK_KEYS)[number]) => {
      const { utmSource, utmMedium } = sourceIn(
        new URL(campaignLink('https://example.sa', key, 'c')).search,
      )!;
      return channelOf({ source: utmSource, medium: utmMedium });
    };
    expect(CAMPAIGN_LINK_KEYS.map(channel)).toEqual([
      'snapchat',
      'tiktok',
      'meta',
      'x',
      'google_ads',
      'whatsapp',
      'influencer',
      'offline',
    ]);
  });

  it('and its bill are one campaign however each was written', () => {
    const link = campaignLink('https://example.sa/offer', 'tiktok', 'Summer  Sale');
    const said = sourceIn(new URL(link).search)!.utmCampaign;
    expect(campaignKey(said)).toBe('summer-sale');
    expect(campaignKey(' summer sale ')).toBe('summer-sale');
    expect(campaignKey('عرض الصيف')).toBe('عرض-الصيف');
    expect(campaignKey(null)).toBe('');
    expect(campaignKey('x'.repeat(300))).toHaveLength(120);
  });

  it('are read back as a name, not as an address', () => {
    expect(campaignName(campaignWord(' عرض الصيف '))).toBe('عرض الصيف');
    expect(campaignName('ramadan--majlis-')).toBe('ramadan majlis');
    // Another tool's own words stay as it wrote them.
    expect(campaignName('sa_brand_search')).toBe('sa_brand_search');
  });
});

it('covers every code with a name of its own', () => {
  const known: TagCode[] = ['ga4', 'gtm', 'googleAds', 'metaPixel', 'tiktokPixel', 'snapPixel'];
  for (const key of known) expect(TAG_CODES).toHaveProperty(key);
});
