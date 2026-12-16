/** Why a subscription call was refused. Add the codes to your project's `ERROR_CODES`. */
export const SUBSCRIPTION_ERROR_CODES = {
  /** No plan with that key. */
  PLAN_NOT_FOUND: 'PLAN_NOT_FOUND',
  /** The plan has no price for that interval. */
  PLAN_PRICE_NOT_FOUND: 'PLAN_PRICE_NOT_FOUND',
  /** The quantity is not a whole number of 1 or more. */
  SUBSCRIPTION_QUANTITY_INVALID: 'SUBSCRIPTION_QUANTITY_INVALID',
  /** The subscription has ended: start a new one. */
  SUBSCRIPTION_ENDED: 'SUBSCRIPTION_ENDED',
  /** It cannot be changed now (its first invoice is not paid yet). */
  SUBSCRIPTION_NOT_CHANGEABLE: 'SUBSCRIPTION_NOT_CHANGEABLE',
} as const;
export type SubscriptionErrorCode =
  (typeof SUBSCRIPTION_ERROR_CODES)[keyof typeof SUBSCRIPTION_ERROR_CODES];

export class SubscriptionError extends Error {
  constructor(
    readonly code: SubscriptionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SubscriptionError';
  }
}
