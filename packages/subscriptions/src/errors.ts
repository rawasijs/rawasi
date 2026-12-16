/** Why a subscription call was refused. Add the codes to your project's `ERROR_CODES`. */
export const SUBSCRIPTION_ERROR_CODES = [
  'PLAN_NOT_FOUND',
  'PLAN_PRICE_NOT_FOUND',
  'SUBSCRIPTION_QUANTITY_INVALID',
  'SUBSCRIPTION_ENDED',
  'SUBSCRIPTION_NOT_CHANGEABLE',
] as const;
export type SubscriptionErrorCode = (typeof SUBSCRIPTION_ERROR_CODES)[number];

export class SubscriptionError extends Error {
  constructor(
    readonly code: SubscriptionErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'SubscriptionError';
  }
}
