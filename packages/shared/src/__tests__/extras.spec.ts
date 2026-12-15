import { describe, expect, it } from 'vitest';
import { distanceKm, isValidLatLng } from '../geo';
import { formatSequence } from '../sequence';
import { zatcaQr } from '../zatca';

// shared builds without DOM or Node types; the test runtime has both.
const { atob, btoa, TextDecoder } = globalThis as unknown as {
  atob: (s: string) => string;
  btoa: (s: string) => string;
  TextDecoder: new () => { decode: (b: Uint8Array) => string };
};

function decodeTlv(b64: string): string[] {
  const bytes = Uint8Array.from(atob(b64), (c: string) => c.charCodeAt(0));
  const out: string[] = [];
  for (let i = 0; i < bytes.length;) {
    const len = bytes[i + 1]!;
    out.push(new TextDecoder().decode(bytes.subarray(i + 2, i + 2 + len)));
    i += 2 + len;
  }
  return out;
}

describe('zatcaQr', () => {
  it('encodes the five tags as TLV base64, Arabic included', () => {
    const qr = zatcaQr({
      sellerName: 'شركة النخبة',
      vatNumber: '310122393500003',
      timestamp: '2026-12-14T09:30:00.000Z',
      totalWithVat: 115000,
      vatTotal: 15000,
    });
    expect(decodeTlv(qr)).toEqual([
      'شركة النخبة',
      '310122393500003',
      '2026-12-14T09:30:00Z',
      '1150.00',
      '150.00',
    ]);
    expect(qr).toBe(
      btoa(String.fromCharCode(...Uint8Array.from(atob(qr), (c: string) => c.charCodeAt(0)))),
    );
  });
  it('refuses a bad VAT number', () => {
    expect(() =>
      zatcaQr({
        sellerName: 'x',
        vatNumber: '123',
        timestamp: new Date(),
        totalWithVat: 1,
        vatTotal: 0,
      }),
    ).toThrow(/15 digits/);
  });
});

describe('formatSequence', () => {
  it('pads and joins', () => {
    expect(formatSequence('INV', 123, { year: 2026 })).toBe('INV-2026-000123');
    expect(formatSequence('Q', 7, { pad: 3 })).toBe('Q-007');
    expect(() => formatSequence('X', 0)).toThrow();
  });
});

describe('distanceKm', () => {
  it('measures Riyadh to Jeddah at about 850 km', () => {
    const d = distanceKm({ lat: 24.7136, lng: 46.6753 }, { lat: 21.4858, lng: 39.1925 });
    expect(d).toBeGreaterThan(840);
    expect(d).toBeLessThan(860);
    expect(distanceKm({ lat: 1, lng: 1 }, { lat: 1, lng: 1 })).toBe(0);
  });
  it('validates coordinates', () => {
    expect(isValidLatLng({ lat: 24.7, lng: 46.6 })).toBe(true);
    expect(isValidLatLng({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidLatLng(null)).toBe(false);
  });
});
