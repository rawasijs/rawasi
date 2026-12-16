export const PASSWORD_SERVICE = Symbol('PASSWORD_SERVICE');

/** Where a reset code goes: the account's email, or its mobile. */
export type ResetDestination = { email: string } | { mobile: string };

export interface IPasswordService {
  /** Sends a code when the account exists (in the background); the answer never says whether it does. */
  forgot(to: ResetDestination): Promise<void>;
  /** A new password with the code that was sent: signs the person out everywhere. */
  reset(to: ResetDestination, code: string, password: string): Promise<void>;
  /** My new password, with my current one: signs out my other devices. */
  change(
    userId: string,
    currentSessionId: string | null,
    currentPassword: string,
    newPassword: string,
  ): Promise<void>;
}
