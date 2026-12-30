import { describe, expect, it } from 'vitest';
import { readOffices } from '../offices';

describe('the offices as stored', () => {
  it('reads what is whole and leaves out the rest', () => {
    const mapUrl = 'https://maps.app.goo.gl/a';
    expect(readOffices(undefined)).toEqual([]);
    expect(readOffices({})).toEqual([]);
    expect(
      readOffices([
        null,
        'x',
        { name: { ar: 'بلا رابط' } },
        { mapUrl },
        { name: { ar: 'رابط آخر' }, mapUrl: 'https://example.com/maps' },
        { name: { ar: 'جدة' }, mapUrl },
      ]),
    ).toEqual([{ name: { ar: 'جدة', en: null }, address: null, mapUrl, phone: null }]);
  });
});
