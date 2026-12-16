import { defineJob } from '@rawasi/nest-jobs';

/** Ids only: the code is made and sent inside the job, never carried in the queue. */
export interface SendResetCodeData {
  userId: string;
  via: 'email' | 'sms';
}

/** One try: a failed send leaves a code behind, so asking again is the way (after a minute). */
export const SEND_RESET_CODE = defineJob<SendResetCodeData>('send-reset-code', { attempts: 1 });
