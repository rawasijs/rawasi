import {
  emailKey,
  given,
  isOk,
  jsonOf,
  money,
  phoneDigits,
  said,
  sha256,
  type ConversionProvider,
} from './conversion';

const CONVERSIONS_API = 'https://tr.snapchat.com/v3';
/** Snapchat names no «lead» and no «application»: the closest one, and one of the project's own. */
const NAMES = { lead: 'SIGN_UP', application: 'CUSTOM_EVENT_2', purchase: 'PURCHASE' } as const;

/** Snapchat's Conversions API. */
export const snapchat: ConversionProvider = {
  events: ['lead', 'application', 'purchase'],
  request(c, { id, secret, test }) {
    const email = emailKey(c.email);
    const phone = phoneDigits(c.phone);
    const amount = money(c);
    const path = test ? 'events/validate' : 'events';
    return {
      url: `${CONVERSIONS_API}/${encodeURIComponent(id)}/${path}?access_token=${encodeURIComponent(secret)}`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        data: [
          {
            event_name: NAMES[c.event],
            // Milliseconds: it takes seconds too, and asks for these.
            event_time: c.happenedAt.getTime(),
            event_id: c.reference,
            event_source_url: c.url,
            action_source: 'website',
            user_data: given({
              em: email && [sha256(email)],
              ph: phone && [sha256(phone)],
              sc_click_id: c.signals?.scClickId,
              sc_cookie1: c.signals?.scCookie,
              client_ip_address: c.signals?.ip,
              client_user_agent: c.signals?.userAgent,
            }),
            custom_data: given({
              event_tag: c.event,
              ...(amount ? { ...amount, order_id: c.reference } : {}),
            }),
          },
        ],
      }),
    };
  },
  problem(answer) {
    const { status, reason, error_message } = jsonOf(answer.body);
    return isOk(answer) && status !== 'INVALID' ? null : said(answer, reason ?? error_message);
  },
};
