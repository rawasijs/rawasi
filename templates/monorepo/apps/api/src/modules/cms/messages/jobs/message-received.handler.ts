import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { truncateText } from '@rawasi/shared';
import { ENV, type Env } from '../../../../config/env';
import { TEMPLATES } from '../../../../notify/templates';
import {
  CMS_MESSAGES_REPOSITORY,
  type ICmsMessagesRepository,
} from '../interfaces/messages.repository.interface';
import { CMS_MESSAGE_RECEIVED, type MessageReceivedData } from './message-received.job';

/** Emails a visitor's message to the site's address (its settings); none set, none sent. */
@Injectable()
@HandlesJob(CMS_MESSAGE_RECEIVED)
export class MessageReceivedHandler implements JobHandler<MessageReceivedData> {
  private readonly logger = new Logger(MessageReceivedHandler.name);

  constructor(
    @Inject(CMS_MESSAGES_REPOSITORY) private readonly messages: ICmsMessagesRepository,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ messageId }: MessageReceivedData, ctx: JobContext): Promise<void> {
    const [message, to] = await Promise.all([
      this.messages.findById(messageId),
      this.messages.notifyEmail(),
    ]);
    if (!message || !to) return;
    const [sent] = await this.notifier.notify({
      templateKey: TEMPLATES.cmsMessage.key,
      recipient: { email: to, locale: 'ar' },
      vars: {
        name: message.name,
        email: message.email ?? '—',
        mobile: message.mobile ?? '—',
        subject:
          message.subject ??
          (truncateText(message.body, 60) || (message.page?.title ?? message.name)),
        page: message.page?.title ?? 'تواصل معنا',
        body: message.body || '—',
        link: `${this.env.APP_URL.replace(/\/+$/, '')}/cms/messages/${message.id}`,
      },
      channels: ['email'],
    });
    if (sent?.status !== 'sent') {
      this.logger.warn(`${ctx.name} #${ctx.id}: not emailed (${sent?.reason ?? '-'})`);
      // Thrown so the job tries again (3 times); the message is kept either way.
      throw new Error(`The message ${messageId} was not emailed`);
    }
  }
}
