import { defineJob } from '@rawasi/nest-jobs';

export interface SendWebhookData {
  deliveryId: string;
}
/** One try of one delivery; the next one, when it is not taken, is a job of its own. */
export const SEND_WEBHOOK = defineJob<SendWebhookData>('send-webhook', { attempts: 3 });

/** Every hour: those whose job was lost, sent; those of a month ago, forgotten. */
export const TIDY_WEBHOOKS = defineJob<Record<string, never>>('tidy-webhooks', { attempts: 2 });
