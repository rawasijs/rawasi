import { describe, expect, it } from 'vitest';
import {
  browserSignals,
  campaignKey,
  countedSource,
  readSource,
  referrerHost,
  rememberSource,
  sentSource,
  sourceIn,
  type SourceStore,
  type Visit,
} from '../index';

const NOW = new Date('2027-01-01T00:00:00Z');
const later = (days: number) => new Date(NOW.getTime() + days * 24 * 60 * 60 * 1000);

/** A browser: what it keeps for the tab, and what past it. */
function browser() {
  const store = (): SourceStore & { all: Map<string, string> } => {
    const all = new Map<string, string>();
    return {
      all,
      getItem: (k) => all.get(k) ?? null,
      setItem: (k, v) => void all.set(k, v),
      removeItem: (k) => void all.delete(k),
    };
  };
  const own = { tab: store(), browser: store() };
  const open = (pathname: string, search = '', more: Partial<Visit> = {}) =>
    rememberSource({
      pathname,
      search,
      hostname: 'example.sa',
      referrer: '',
      cookies: '',
      mode: 'ask',
      now: NOW,
      stores: () => own,
      ...more,
    });
  return { own, open, closeTab: () => own.tab.all.clear() };
}

describe('the advert a visit came from', () => {
  it('is read off the address, and is nothing where none is named', () => {
    expect(sourceIn('?utm_source=snapchat&utm_campaign= summer &x=1&ScCid=abc')).toEqual({
      utmSource: 'snapchat',
      utmCampaign: 'summer',
      scClickId: 'abc',
    });
    expect(sourceIn('?page=2')).toBeNull();
    // A word too long is cut; an id cut would be no id.
    expect(sourceIn(`?utm_term=${'x'.repeat(200)}&gclid=${'x'.repeat(600)}`)).toEqual({
      utmTerm: 'x'.repeat(120),
    });
  });

  it('is never cut through an emoji, which no database would keep', () => {
    const word = `${'x'.repeat(119)}😀`;
    expect(sourceIn(`?utm_campaign=${word}`)).toEqual({ utmCampaign: 'x'.repeat(119) });
    expect(readSource(JSON.stringify({ utmCampaign: word }))).toEqual({
      utmCampaign: 'x'.repeat(119),
    });
    expect(campaignKey(word)).toBe('x'.repeat(119));
  });

  it('is taken back from a form as texts alone', () => {
    expect(readSource('{"utmSource":"google","utmMedium":5,"other":"x"}')).toEqual({
      utmSource: 'google',
    });
    for (const nothing of ['not json', '', 'null', null, undefined])
      expect(readSource(nothing)).toEqual({});
  });

  it('is another site’s name, never this one’s nor its whole address', () => {
    expect(referrerHost('https://www.google.com/search?q=x', 'example.sa')).toBe('www.google.com');
    expect(referrerHost('https://example.sa/blog', 'example.sa')).toBeUndefined();
    expect(referrerHost('android-app://com.x', 'example.sa')).toBeUndefined();
    expect(referrerHost('', 'example.sa')).toBeUndefined();
  });

  it('is kept for the tab with the page it began on, until another advert brings them', () => {
    const { open } = browser();
    expect(open('/summer', '?utm_source=snapchat')).toEqual({
      utmSource: 'snapchat',
      landingPath: '/summer',
    });
    expect(open('/contact').landingPath).toBe('/summer');
    expect(open('/blog', '?utm_source=snapchat&page=2').landingPath).toBe('/summer');
    expect(open('/offer', '?gclid=G')).toEqual({ gclid: 'G', landingPath: '/offer' });
  });

  it('is kept past the tab only for whoever may be measured, and for ninety days', () => {
    const { own, open, closeTab } = browser();
    open('/summer', '?utm_source=tiktok');
    expect(own.browser.getItem('source')).toBeNull();
    // They agree on the page they landed on.
    const agreed = { cookies: 'consent=granted' };
    open('/summer', '?utm_source=tiktok', agreed);
    closeTab();
    expect(open('/', '', agreed).utmSource).toBe('tiktok');
    closeTab();
    expect(open('/', '', { ...agreed, now: later(60) }).utmSource).toBe('tiktok');
    closeTab();
    expect(open('/', '', { ...agreed, now: later(95) })).toEqual({ landingPath: '/' });
    // They change their mind: nothing stays.
    open('/', '?utm_source=x', agreed);
    expect(own.browser.getItem('source')).not.toBeNull();
    open('/', '', { cookies: 'consent=denied' });
    expect(own.browser.getItem('source')).toBeNull();
  });

  it('is known by the page the advert opened where the browser keeps nothing', () => {
    const { open } = browser();
    const refused = () => {
      throw new Error('SecurityError');
    };
    expect(open('/summer', '?utm_source=x', { stores: refused })).toEqual({
      utmSource: 'x',
      landingPath: '/summer',
    });
    expect(open('/contact', '', { stores: refused })).toEqual({ landingPath: '/contact' });
  });

  it('is counted without the click’s own id', () => {
    expect(countedSource({ utmSource: 'google', gclid: 'SECRET', landingPath: '/' })).toEqual({
      utmSource: 'google',
      click: 'gclid',
    });
    expect(countedSource({ landingPath: '/' })).toEqual({});
  });
});

describe('what a request says of it', () => {
  it('is read without trusting it: a message is never refused over its advert', () => {
    expect(
      sentSource({
        utmSource: 'google',
        utmTerm: 'x'.repeat(200),
        landingPath: 5,
        gclid: 'x'.repeat(600),
        fbclid: 'CLICK',
        consent: 'granted',
        fbp: 'fb.1.2.3',
        ttp: 'x'.repeat(300),
        other: 'x',
      }),
    ).toEqual({
      utmSource: 'google',
      utmTerm: 'x'.repeat(120),
      fbclid: 'CLICK',
      consent: 'granted',
      fbp: 'fb.1.2.3',
    });
    expect(sentSource({ consent: 'yes' })).toEqual({});
    for (const nothing of [null, undefined, 'utm_source=google', 5]) {
      expect(sentSource(nothing)).toEqual({});
    }
  });

  it('names a page of the site itself, or none: the platforms are told of it', () => {
    for (const landingPath of ['/', '/en/summer', '/%D8%A7%D9%84%D8%B9%D8%B1%D8%B6']) {
      expect(sentSource({ landingPath })).toEqual({ landingPath });
    }
    for (const landingPath of [
      'https://elsewhere.example/offer',
      '//elsewhere.example',
      '/\\elsewhere.example',
      '/\t/elsewhere.example',
      'http://',
      'summer',
    ]) {
      expect(sentSource({ utmSource: 'x', landingPath })).toEqual({ utmSource: 'x' });
    }
  });
});

describe('what the browser says beside a form', () => {
  it('is the answer, and the platforms’ own cookies', () => {
    expect(
      browserSignals('a=1; consent=granted; _fbp=fb.1.2.3; _ga=GA1.1.123.456; _scid=%7Bx%7D'),
    ).toEqual({
      consent: 'granted',
      fbp: 'fb.1.2.3',
      gaClientId: '123.456',
      scCookie: '{x}',
    });
    expect(browserSignals(null)).toEqual({});
    // Longer than it can be, or badly written: no id.
    expect(browserSignals(`_fbp=${'x'.repeat(300)}; _ga=GA9; _ttp=%E0%A4%A`)).toEqual({
      ttp: '%E0%A4%A',
    });
  });
});
