import type { RecoveryCodesDto, TwoFactorSetupDto } from '../dto/two-factor.dto';

export const TWO_FACTOR_SERVICE = Symbol('TWO_FACTOR_SERVICE');

export interface ITwoFactorService {
  /** A new secret for the authenticator app; two-step sign-in stays off until `enable`. */
  setup(userId: string): Promise<TwoFactorSetupDto>;
  /** Turns it on with a code from the app; the recovery codes are shown this once. */
  enable(userId: string, code: string): Promise<RecoveryCodesDto>;
  /** Turns it off with a code from the app or a recovery code. */
  disable(userId: string, code: string): Promise<void>;
  /** A sign-in's second step: whether the code (app or recovery) is right. A few tries per person, then RATE_LIMITED. */
  check(userId: string, code: string): Promise<boolean>;
}
