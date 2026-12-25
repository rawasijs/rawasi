import { describe, expect, it } from 'vitest';
import {
  attributionOf,
  CHANNEL_LABELS,
  channelOf,
  consentCookie,
  inheritedAttribution,
  MARKETING_CHANNELS,
  mayMeasure,
  readConsent,
  shownSource,
  type VisitOrigin,
} from '../index';

describe('the channel a visit came by', () => {
  it('has a name in both languages', () => {
    for (const channel of MARKETING_CHANNELS)
      expect(CHANNEL_LABELS[channel].ar && CHANNEL_LABELS[channel].en).toBeTruthy();
  });

  it.each<[VisitOrigin, string]>([
    // What the link says of itself comes first.
    [{ source: 'Snapchat', referrer: 'www.google.com' }, 'snapchat'],
    [{ source: 'ig', medium: 'paid_social' }, 'meta'],
    [{ source: 'twitter' }, 'x'],
    [{ source: 'newsletter' }, 'email'],
    [{ source: 'print', medium: 'qr' }, 'offline'],
    [{ source: 'google' }, 'google'],
    [{ source: 'google', medium: 'cpc' }, 'google_ads'],
    [{ source: 'google', clicks: { gclid: 'G' } }, 'google_ads'],
    [{ source: 'adwords' }, 'google_ads'],
    [{ source: 'partner-site' }, 'other'],
    // Then the platform's click.
    [{ clicks: { gbraid: 'G' } }, 'google_ads'],
    [{ clicks: { ttclid: 'T' } }, 'tiktok'],
    [{ clicks: { scClickId: 'S' } }, 'snapchat'],
    [{ clicks: { twclid: 'X' } }, 'x'],
    [{ clicks: { liFatId: 'L' } }, 'linkedin'],
    [{ clicks: { fbclid: 'F' }, referrer: 'l.facebook.com' }, 'meta'],
    [{ medium: 'sms' }, 'sms'],
    [{ medium: 'email' }, 'email'],
    // Then the site that linked here.
    [{ referrer: 'www.google.com.sa' }, 'google'],
    [{ referrer: 'l.instagram.com' }, 'meta'],
    [{ referrer: 't.co' }, 'x'],
    [{ referrer: 'wa.me' }, 'whatsapp'],
    [{ referrer: 'netflix.com' }, 'referral'],
    [{ referrer: 'news.example.com' }, 'referral'],
    [{ medium: 'banner' }, 'other'],
    [{}, 'direct'],
    [{ source: '  ', clicks: { gclid: '' } }, 'direct'],
  ])('%j is %s', (origin, channel) => {
    expect(channelOf(origin)).toBe(channel);
  });
});

describe('the visitor’s consent', () => {
  it('is a yes or a no in a cookie, and nothing else', () => {
    expect(readConsent('a=1; consent=granted; b=2')).toBe('granted');
    expect(readConsent('consent=denied')).toBe('denied');
    for (const none of ['myconsent=granted', 'consent=grantedly', '', null, undefined])
      expect(readConsent(none)).toBeNull();
  });

  it('is kept half a year, for the whole site', () => {
    expect(consentCookie('granted')).toBe(
      'consent=granted; Path=/; Max-Age=15552000; SameSite=Lax; Secure',
    );
    expect(consentCookie('denied', { secure: false })).not.toContain('Secure');
  });

  it('waits, or stops, or is not asked, as the owner chose', () => {
    expect([mayMeasure('ask', null), mayMeasure('ask', 'granted')]).toEqual([false, true]);
    expect([mayMeasure('notice', null), mayMeasure('notice', 'denied')]).toEqual([true, false]);
    expect(mayMeasure('off', 'denied')).toBe(true);
  });
});

describe('where a record came from', () => {
  const sent = {
    utmSource: 'snapchat',
    utmCampaign: 'summer',
    landingPath: '/summer',
    scClickId: 'CLICK',
    fbp: 'fb.1.2.3',
  };
  const visitor = { ip: '203.0.113.7', userAgent: 'Safari' };

  it('keeps what matches it to a click only where the visitor may be measured', () => {
    const agreed = attributionOf({ ...sent, consent: 'granted' }, 'ask', visitor);
    expect(agreed).toEqual({
      channel: 'snapchat',
      utmSource: 'snapchat',
      utmMedium: null,
      utmCampaign: 'summer',
      utmTerm: null,
      utmContent: null,
      referrer: null,
      landingPath: '/summer',
      adSignals: {
        scClickId: 'CLICK',
        fbp: 'fb.1.2.3',
        ip: '203.0.113.7',
        userAgent: 'Safari',
      },
    });
    for (const [mode, consent] of [
      ['ask', undefined],
      ['ask', 'denied'],
      ['notice', 'denied'],
    ] as const) {
      const kept = attributionOf({ ...sent, ...(consent ? { consent } : {}) }, mode, visitor);
      expect(kept).toMatchObject({ channel: 'snapchat', utmCampaign: 'summer', adSignals: null });
    }
    // May be measured, but nothing is known of them: not the same as may not.
    expect(attributionOf({}, 'off')).toMatchObject({ channel: 'direct', adSignals: {} });
    // Nothing sent is not a visit straight to the address: nobody said.
    for (const nothing of [null, undefined])
      expect(attributionOf(nothing, 'off', visitor)).toMatchObject({
        channel: null,
        landingPath: null,
        adSignals: null,
      });
  });

  it('is an earlier visit’s when this one says nothing', () => {
    const first = attributionOf({ ...sent, consent: 'granted' }, 'ask', visitor);
    const straight = attributionOf({ landingPath: '/' }, 'ask');
    expect(inheritedAttribution(straight, first)).toMatchObject({
      channel: 'snapchat',
      landingPath: '/summer',
      // Not agreed to this time: not measured this time.
      adSignals: null,
    });
    const agreedAgain = attributionOf({ consent: 'granted', fbp: 'fb.9' }, 'ask');
    expect(inheritedAttribution(agreedAgain, first).adSignals).toMatchObject({
      scClickId: 'CLICK',
      fbp: 'fb.9',
    });
    const other = attributionOf({ utmSource: 'google' }, 'ask');
    expect(inheritedAttribution(other, first)).toBe(other);
    expect(inheritedAttribution(straight, null)).toBe(straight);
    // A payment nobody was on the site for: what was allowed when they asked still is.
    const payment = attributionOf(null, 'ask');
    expect(inheritedAttribution(payment, first)).toBe(first);
    expect(inheritedAttribution(payment, null)).toBe(payment);
  });

  it('is shown without the platforms’ ids', () => {
    const kept = attributionOf({ ...sent, consent: 'granted' }, 'ask', visitor);
    expect(shownSource(kept)).not.toHaveProperty('adSignals');
    expect(shownSource(kept).utmCampaign).toBe('summer');
  });
});
