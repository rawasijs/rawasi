/**
 * Whether a visitor may be measured: how the site asks, and what they answered. Nothing answered
 * yet is not a yes.
 */

/** `ask` waits for a yes, `notice` measures until a no, `off` asks nothing. */
export const CONSENT_MODES = ['ask', 'notice', 'off'] as const;
export type ConsentMode = (typeof CONSENT_MODES)[number];

export const CONSENT_ANSWERS = ['granted', 'denied'] as const;
export type ConsentAnswer = (typeof CONSENT_ANSWERS)[number];

/** The cookie the answer is kept in: the site's server reads it with every form. */
export const CONSENT_COOKIE = 'consent';
const HALF_A_YEAR = 180 * 24 * 60 * 60;

/** The visitor's answer in a `Cookie` header or `document.cookie`, or null when they gave none. */
export const readConsent = (cookies: string | null | undefined): ConsentAnswer | null =>
  (/(?:^|;\s*)consent=(granted|denied)(?:;|$)/.exec(cookies ?? '')?.[1] as
    ConsentAnswer | undefined) ?? null;

/** The answer as a cookie, kept half a year: `document.cookie = consentCookie('granted')`. */
export const consentCookie = (answer: ConsentAnswer, { secure = true } = {}): string =>
  `${CONSENT_COOKIE}=${answer}; Path=/; Max-Age=${HALF_A_YEAR}; SameSite=Lax${secure ? '; Secure' : ''}`;

/** Whether a visitor may be measured, and told of to the ad platforms. */
export const mayMeasure = (mode: ConsentMode, answer: ConsentAnswer | null | undefined): boolean =>
  mode === 'off' || answer === 'granted' || (mode === 'notice' && answer !== 'denied');
