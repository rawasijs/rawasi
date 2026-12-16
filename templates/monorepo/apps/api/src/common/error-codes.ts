import { BASE_ERROR_CODES } from '@rawasi/shared';
import { appErrorFor } from '@rawasi/nest-common';
import { SUBSCRIPTIONS_ERROR_CODES } from '@rawasi/nest-subscriptions';
import { PAYMENT_ERROR_CODES } from '@rawasi/payments';
import { SUBSCRIPTION_ERROR_CODES } from '@rawasi/subscriptions';

/** The app's error codes: added, never renamed. Clients branch on these, never on messages. */
export const ERROR_CODES = {
  ...BASE_ERROR_CODES,
  USER_EMAIL_TAKEN: 'USER_EMAIL_TAKEN',
  USER_MOBILE_TAKEN: 'USER_MOBILE_TAKEN',
  USER_SELF_CHANGE: 'USER_SELF_CHANGE',
  /** Changing my password: the current one I typed is wrong. */
  CURRENT_PASSWORD_WRONG: 'CURRENT_PASSWORD_WRONG',
  MFA_ALREADY_ENABLED: 'MFA_ALREADY_ENABLED',
  MFA_NOT_ENABLED: 'MFA_NOT_ENABLED',
  /** Turning two-step sign-in on before its setup (the secret) was started. */
  MFA_SETUP_REQUIRED: 'MFA_SETUP_REQUIRED',
  /** An invitation link that is wrong, used or expired. */
  INVITATION_INVALID: 'INVITATION_INVALID',
  ROLE_NAME_TAKEN: 'ROLE_NAME_TAKEN',
  ROLE_IN_USE: 'ROLE_IN_USE',
  UNKNOWN_PERMISSION: 'UNKNOWN_PERMISSION',
  // Subscriptions: the module's codes, the plans' rules, and what the payment gateway refused.
  ...SUBSCRIPTIONS_ERROR_CODES,
  ...SUBSCRIPTION_ERROR_CODES,
  PAYMENT_DETAILS_MISSING: PAYMENT_ERROR_CODES.PAYMENT_DETAILS_MISSING,
  PAYMENT_DECLINED: PAYMENT_ERROR_CODES.PAYMENT_DECLINED,
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** `AppError` typed to this app's codes. */
export const AppError = appErrorFor<ErrorCode>();
