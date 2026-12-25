import { defineJob } from '@rawasi/nest-jobs';

export interface ConversionHappenedData {
  conversionId: string;
}

/** Something was counted: each platform connected gets a delivery of its own. */
export const CONVERSION_HAPPENED = defineJob<ConversionHappenedData>('conversion-happened', {
  attempts: 3,
});

export interface SendConversionData {
  deliveryId: string;
}

/** How many times a platform that does not answer is tried. */
export const SEND_CONVERSION_TRIES = 6;

/** One thing told to one platform: tried again, later each time, while nobody answers. */
export const SEND_CONVERSION = defineJob<SendConversionData>('send-conversion', {
  attempts: SEND_CONVERSION_TRIES,
  backoffMs: 60_000,
});

/** Every night: what matched old requests to adverts, and old deliveries, forgotten. */
export const PRUNE_AD_SIGNALS = defineJob<Record<string, never>>('prune-ad-signals', {
  attempts: 2,
});
