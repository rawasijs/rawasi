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

/** Emails a visitor's message to who its form names, else to the site's address; none, none sent. */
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
      this.messages.notifyEmails(messageId),
    ]);
    if (!message) return;
    const vars = {
      name: message.name,
      email: message.email ?? '—',
      mobile: message.mobile ?? '—',
      subject:
        message.subject ??
        message.form?.name ??
        (truncateText(message.body, 60) || (message.page?.title ?? message.name)),
      page: message.page?.title ?? message.form?.name ?? 'تواصل معنا',
      body: message.body || '—',
      link: `${this.env.APP_URL.replace(/\/+$/, '')}/cms/messages/${message.id}`,
    };
    let failed = 0;
    for (const email of to) {
      const [sent] = await this.notifier.notify({
        templateKey: TEMPLATES.cmsMessage.key,
        recipient: { email, locale: 'ar' },
        vars,
        channels: ['email'],
      });
      if (sent?.status === 'sent') continue;
      failed += 1;
      this.logger.warn(`${ctx.name} #${ctx.id}: not emailed (${sent?.reason ?? '-'})`);
    }
    // Thrown so the job tries again (3 times) while nobody was told: whoever was is not told twice.
    // The message is kept either way.
    if (failed > 0 && failed === to.length)
      throw new Error(`The message ${messageId} was not emailed`);
  }
}
