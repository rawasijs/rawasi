import type { Prisma } from '../../../generated/prisma';
import type { CmsSeoSettingsDto } from './dto/seo.dto';

export const DEFAULT_SEO: CmsSeoSettingsDto = {
  titlePattern: null,
  organizationType: 'Organization',
  hideSite: false,
  blockAi: false,
  indexNow: true,
  verification: {},
  analytics: {},
  business: { hours: [], geo: null, priceRange: null, city: null },
};

const record = (v: unknown): Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {};

/**
 * The search settings as stored, a new one at its default: only what the settings are (the
 * IndexNow key kept beside them stays inside the API).
 */
export function readSeo(stored: Prisma.JsonValue | null | undefined): CmsSeoSettingsDto {
  const s = record(stored) as Partial<CmsSeoSettingsDto>;
  return {
    titlePattern: s.titlePattern ?? DEFAULT_SEO.titlePattern,
    organizationType: s.organizationType ?? DEFAULT_SEO.organizationType,
    hideSite: s.hideSite ?? DEFAULT_SEO.hideSite,
    blockAi: s.blockAi ?? DEFAULT_SEO.blockAi,
    indexNow: s.indexNow ?? DEFAULT_SEO.indexNow,
    verification: { ...record(s.verification) },
    analytics: { ...record(s.analytics) },
    business: { ...DEFAULT_SEO.business, ...record(s.business) },
  };
}
