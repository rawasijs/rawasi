import {
  emailKey,
  given,
  isOk,
  jsonOf,
  money,
  phoneDigits,
  said,
  seconds,
  sha256,
  type ConversionProvider,
} from './conversion';

const EVENTS_API = 'https://business-api.tiktok.com/open_api/v1.3/event/track/';
const NAMES = { lead: 'Lead', application: 'SubmitApplication', purchase: 'Purchase' } as const;

/** TikTok's Events API. */
export const tiktok: ConversionProvider = {
  events: ['lead', 'application', 'purchase'],
  request(c, { id, secret, testCode, test }) {
    const email = emailKey(c.email);
    const phone = phoneDigits(c.phone);
    const amount = money(c);
    return {
      url: EVENTS_API,
      headers: { 'content-type': 'application/json', 'access-token': secret },
      body: JSON.stringify({
        event_source: 'web',
        event_source_id: id,
        ...(test && testCode ? { test_event_code: testCode } : {}),
        data: [
          {
            event: NAMES[c.event],
            event_time: seconds(c.happenedAt),
            event_id: c.reference,
            user: given({
              email: email && sha256(email),
              // With its plus sign, unlike the others.
              phone: phone && sha256(`+${phone}`),
              ttclid: c.signals?.ttclid,
              ttp: c.signals?.ttp,
              ip: c.signals?.ip,
              user_agent: c.signals?.userAgent,
            }),
            page: { url: c.url },
            ...(amount ? { properties: amount } : {}),
          },
        ],
      }),
    };
  },
  problem(answer) {
    const { code, message } = jsonOf(answer.body);
    // It answers 200 to what it refuses too: `code` says.
    return isOk(answer) && code === 0 ? null : said(answer, message);
  },
};
