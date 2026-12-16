import type { OtpStore } from '@rawasi/nest-auth';

export const OTP_REPOSITORY = Symbol('OTP_REPOSITORY');

/** The `otp_challenges` table, as @rawasi/nest-auth's `OtpChallenges` reads and writes it. */
export type IOtpRepository = OtpStore;
