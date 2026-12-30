import { isMapAddress } from '@rawasi/cms';
import type { Localized } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';

/** The most offices the site lists. */
export const OFFICES_MAX = 10;

/** One of the offices, or branches: its name and its place on Google Maps. */
export interface Office {
  name: Localized;
  address: Localized | null;
  mapUrl: string;
  phone: string | null;
}

const localized = (value: unknown): Localized | null => {
  if (!value || typeof value !== 'object') return null;
  const { ar, en } = value as Record<string, unknown>;
  return typeof ar === 'string' && ar ? { ar, en: typeof en === 'string' && en ? en : null } : null;
};

/** The offices as stored; one with no name or no place on the map is left out. */
export function readOffices(value: Prisma.JsonValue | undefined): Office[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return [];
    const name = localized(item.name);
    const { mapUrl, phone } = item;
    if (!name || typeof mapUrl !== 'string' || !isMapAddress(mapUrl)) return [];
    return [
      {
        name,
        address: localized(item.address),
        mapUrl,
        phone: typeof phone === 'string' && phone ? phone : null,
      },
    ];
  });
}
