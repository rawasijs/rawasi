import { defineJob } from '@rawasi/nest-jobs';

/** The message's id only: what it says stays in the database. */
export interface MessageReceivedData {
  messageId: string;
}

export const CMS_MESSAGE_RECEIVED = defineJob<MessageReceivedData>('cms-message-received', {
  attempts: 3,
});
