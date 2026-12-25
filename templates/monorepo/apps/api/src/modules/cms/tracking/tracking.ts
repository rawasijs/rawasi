import type { Prisma } from '../../../generated/prisma';
import { recordOf } from '../common/content';
import type { UpdateCmsTrackingDto } from './dto/tracking.dto';

/** Before anything is connected: visitors are asked first. */
export const DEFAULT_TRACKING: UpdateCmsTrackingDto = {
  codes: {},
  consent: { mode: 'ask', text: null, link: null },
};

/** What measures the site's visitors as stored, what was never saved at its usual. */
export function readTracking(stored: Prisma.JsonValue | null | undefined): UpdateCmsTrackingDto {
  const { codes, consent } = recordOf(stored);
  return {
    codes: { ...recordOf(codes) },
    consent: { ...DEFAULT_TRACKING.consent, ...recordOf(consent) },
  };
}
