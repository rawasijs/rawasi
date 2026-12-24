import { given, isOk, jsonOf, money, said, type ConversionProvider } from './conversion';

const COLLECT = 'https://www.google-analytics.com';

/**
 * Google Analytics' Measurement Protocol: payments only, since the browser tells it the rest.
 * Google Ads reads them from there. A payment whose visitor Analytics never saw is not told.
 */
export const ga4: ConversionProvider = {
  events: ['purchase'],
  request(c, { id, secret, test }) {
    const query = new URLSearchParams({ measurement_id: id, api_secret: secret });
    return {
      url: `${COLLECT}${test ? '/debug' : ''}/mp/collect?${query.toString()}`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        client_id: c.signals?.gaClientId ?? '',
        timestamp_micros: c.happenedAt.getTime() * 1000,
        // The signals are kept only where the visitor may be measured (`attributionOf`).
        consent: { ad_user_data: 'GRANTED', ad_personalization: 'GRANTED' },
        events: [
          {
            name: 'purchase',
            params: given({ transaction_id: c.reference, ...money(c), engagement_time_msec: 1 }),
          },
        ],
      }),
    };
  },
  problem(answer) {
    if (!isOk(answer)) return said(answer, null);
    // Only its checking address says what is wrong; the real one takes anything.
    const wrong = jsonOf(answer.body).validationMessages;
    if (!Array.isArray(wrong) || wrong.length === 0) return null;
    return said(answer, (wrong[0] as Record<string, unknown>).description);
  },
};
