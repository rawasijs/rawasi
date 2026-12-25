import { signPayload } from '@rawasi/webhooks';
import { isOk, money, said, seconds, type ConversionProvider } from './conversion';

/** The header the signature is in: `t=…,v1=…`, checked with `verifySignature` (@rawasi/webhooks). */
export const SIGNATURE_HEADER = 'x-webhook-signature';

/**
 * The project's own tools (a CRM, Zapier, Make, a sheet): the record as JSON to an address they
 * give, signed with their secret when there is one. It is their own data on its way to them, so it
 * goes without the ad platforms' ids.
 */
export const webhook: ConversionProvider = {
  events: ['lead', 'application', 'purchase'],
  request(c, { id, secret, test, now }) {
    const amount = money(c);
    const body = JSON.stringify({
      event: c.event,
      test,
      id: c.entityId,
      reference: c.reference,
      happenedAt: c.happenedAt.toISOString(),
      name: c.name,
      phone: c.phone,
      email: c.email,
      value: amount?.value ?? null,
      currency: amount?.currency ?? null,
      ...c.source,
      url: c.url,
      details: c.details ?? {},
    });
    return {
      url: id,
      headers: {
        'content-type': 'application/json',
        ...(secret ? { [SIGNATURE_HEADER]: signPayload(secret, body, seconds(now)) } : {}),
      },
      body,
    };
  },
  problem: (answer) => (isOk(answer) ? null : said(answer, null)),
};
