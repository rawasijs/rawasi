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
  type Conversion,
  type ConversionProvider,
} from './conversion';

const GRAPH = 'https://graph.facebook.com/v27.0';
const NAMES = { lead: 'Lead', application: 'SubmitApplication', purchase: 'Purchase' } as const;

/** The click as Meta's own cookie writes it, made from the link when the cookie was not. */
const click = ({ signals, happenedAt }: Conversion): string | undefined =>
  signals?.fbc ?? (signals?.fbclid ? `fb.1.${happenedAt.getTime()}.${signals.fbclid}` : undefined);

/** Meta's Conversions API: Instagram and Facebook. */
export const meta: ConversionProvider = {
  events: ['lead', 'application', 'purchase'],
  request(c, { id, secret, testCode, test }) {
    const email = emailKey(c.email);
    const phone = phoneDigits(c.phone);
    const amount = money(c);
    return {
      url: `${GRAPH}/${encodeURIComponent(id)}/events`,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        data: [
          {
            event_name: NAMES[c.event],
            event_time: seconds(c.happenedAt),
            event_id: c.reference,
            event_source_url: c.url,
            action_source: 'website',
            user_data: given({
              em: email && [sha256(email)],
              ph: phone && [sha256(phone)],
              fbp: c.signals?.fbp,
              fbc: click(c),
              client_ip_address: c.signals?.ip,
              client_user_agent: c.signals?.userAgent,
            }),
            ...(amount ? { custom_data: amount } : {}),
          },
        ],
        ...(test && testCode ? { test_event_code: testCode } : {}),
        // In the body, never the address: addresses are logged on the way.
        access_token: secret,
      }),
    };
  },
  problem(answer) {
    if (isOk(answer)) return null;
    const error = jsonOf(answer.body).error as Record<string, unknown> | undefined;
    return said(answer, error?.error_user_msg ?? error?.message);
  },
};
