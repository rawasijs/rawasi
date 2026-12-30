import { describe, expect, it } from 'vitest';
import {
  drawnAt,
  isGoogleMapsUrl,
  isMapAddress,
  isMapEmbed,
  mapAddressIn,
  mapIn,
  mapOf,
  placeIn,
} from '../maps';

const EMBED =
  'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3624.1!2d46.675295!3d24.713552!2m3!1f0!5e0!3m2!1sar!2ssa';

describe('a place on Google Maps', () => {
  it('is read from the code of «Embed a map», which opens as a link too', () => {
    const typed = `<iframe src="${EMBED.replaceAll('&', '&amp;')}" width="600" height="450" style="border:0;" loading="lazy"></iframe>`;
    expect(mapAddressIn(typed)).toBe(EMBED);
    expect(isMapEmbed(EMBED)).toBe(true);
    expect(mapOf(EMBED)).toEqual({
      url: 'https://www.google.com/maps/search/?api=1&query=24.713552%2C46.675295',
      embed: EMBED,
    });
    expect(mapIn(EMBED, 'en')).toBe(EMBED);
    // An embed of nowhere opens nothing.
    expect(mapOf('https://www.google.com/maps/embed?pb=!1m1')).toBeNull();
  });

  it.each([
    // The pin itself, before the middle of the screen it was copied from.
    [
      'https://www.google.com/maps/place/%D8%B1/@24.70,46.60,17z/data=!3m1!4b1!8m2!3d24.7135!4d46.6752',
      '24.7135,46.6752',
    ],
    ['https://www.google.com/maps/@24.71,46.67,15z', '24.71,46.67'],
    ['https://maps.google.com/?q=24.71,46.67', '24.71,46.67'],
    ['https://www.google.com/maps?q=برج+المملكة&ftid=0x1', 'برج المملكة'],
    [
      'https://www.google.com/maps/place/%D8%A8%D8%B1%D8%AC+%D8%A7%D9%84%D9%85%D9%85%D9%84%D9%83%D8%A9/',
      'برج المملكة',
    ],
    ['https://maps.app.goo.gl/AbC123', null],
    ['https://www.google.com/maps/place/%E0%A4%A/', null],
  ])('says where it is: %s', (address, place) => {
    expect(placeIn(address)).toBe(place);
  });

  it('is drawn in the page’s language; a short link only once it is followed', () => {
    expect(mapOf('https://maps.app.goo.gl/AbC123')).toEqual({
      url: 'https://maps.app.goo.gl/AbC123',
      embed: null,
    });
    const embed = drawnAt('https://www.google.com/maps/@24.71,46.67,15z')!;
    expect(mapIn(embed, 'en')).toBe(
      'https://www.google.com/maps?q=24.71%2C46.67&z=15&output=embed&hl=en',
    );
    // Asked to agree to cookies first: the place is carried in the address.
    expect(
      drawnAt(
        `https://consent.google.com/ml?continue=${encodeURIComponent('https://www.google.com/maps/@24.71,46.67,15z')}`,
      ),
    ).toBe(embed);
    expect(drawnAt('https://www.google.com/sorry')).toBeNull();
  });

  it('is on one of Google Maps’ own addresses, and says where', () => {
    for (const good of [
      'https://maps.app.goo.gl/AbC123',
      'https://goo.gl/maps/AbC',
      'https://www.google.com/maps/@24.71,46.67,15z',
      EMBED,
    ])
      expect(isMapAddress(good), good).toBe(true);
    for (const bad of [
      'http://www.google.com/maps/@24.71,46.67,15z',
      'https://www.google.com/search?q=maps',
      'https://www.google.com.example.com/maps/x',
      'https://user@www.google.com/maps/x',
      'https://www.google.com/maps/embed?pb=!1m1',
      'javascript:alert(1)',
      'برج المملكة',
    ])
      expect(isMapAddress(bad), bad).toBe(false);
    expect(isGoogleMapsUrl(null)).toBe(false);
  });
});
