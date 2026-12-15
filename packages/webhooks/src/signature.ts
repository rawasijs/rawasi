import { createHmac } from 'node:crypto';
import { safeEqual } from '@rawasi/server';

/**
 * `t=<unix seconds>,v1=<hex HMAC-SHA256 of "<t>.<body>">`. The receiver recomputes it with the
 * shared secret and refuses a timestamp outside its tolerance, so a captured delivery cannot be
 * replayed later.
 */
export function signPayload(secret: string, body: string, timestampSeconds: number): string {
  const mac = createHmac('sha256', secret).update(`${timestampSeconds}.${body}`).digest('hex');
  return `t=${timestampSeconds},v1=${mac}`;
}

/** For receivers (and partners' docs): true when the signature is valid and recent. */
export function verifySignature(
  header: string | null | undefined,
  body: string,
  secret: string,
  nowSeconds: number,
  toleranceSeconds = 300,
): boolean {
  if (!header) return false;
  const parts = Object.fromEntries(
    header.split(',').map((p) => {
      const i = p.indexOf('=');
      return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
    }),
  ) as Record<string, string | undefined>;
  const t = Number(parts.t);
  if (!Number.isInteger(t) || !parts.v1) return false;
  if (Math.abs(nowSeconds - t) > toleranceSeconds) return false;
  return safeEqual(signPayload(secret, body, t), `t=${t},v1=${parts.v1}`);
}

/** Header names under a project's prefix: `x-<prefix>-event`, `-delivery`, `-signature`. */
export function webhookHeaderNames(prefix: string) {
  return {
    event: `x-${prefix}-event`,
    delivery: `x-${prefix}-delivery`,
    signature: `x-${prefix}-signature`,
  } as const;
}
