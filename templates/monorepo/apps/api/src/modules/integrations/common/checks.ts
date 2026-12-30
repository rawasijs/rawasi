/** What a try found, one line each; the admin words them (`integrations.checks` in the strings). */
export const CHECK_CODES = [
  'OFF',
  'EMAIL_SENT',
  'SMS_SENT',
  'SEND_FAILED',
  /** Kept in memory or printed in the terminal: nothing reaches anyone. */
  'PRETEND',
  'MOBILE_MISSING',
  /** The payment gateway answered, and took the keys. */
  'GATEWAY_OK',
  /** So it did, and the keys are for trying: no real money is paid with them. */
  'GATEWAY_TEST_KEYS',
  /** So it did, but its own word of a payment is not believed without the webhooks' secret. */
  'WEBHOOK_SECRET_MISSING',
  'GATEWAY_KEYS_REFUSED',
  'GATEWAY_UNREACHABLE',
] as const;
export type CheckCode = (typeof CHECK_CODES)[number];

export const TEST_RESULTS = ['ok', 'warn', 'fail'] as const;
export type TestResult = (typeof TEST_RESULTS)[number];

export interface Check {
  code: CheckCode;
  result: TestResult;
  /** What its words say: a masked address, what the provider answered. */
  meta?: Record<string, string>;
}

export const check = (
  result: TestResult,
  code: CheckCode,
  meta?: Record<string, string>,
): Check => ({ code, result, ...(meta ? { meta } : {}) });
