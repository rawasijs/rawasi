import { Inject, Injectable, Logger } from '@nestjs/common';
import { OtpChallenges } from '@rawasi/nest-auth';
import { Notifier } from '@rawasi/notify';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { isLocale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { TEMPLATES } from '../../../notify/templates';
import { AUTH_REPOSITORY, type IAuthRepository } from '../interfaces/auth.repository.interface';
import { SEND_RESET_CODE, type SendResetCodeData } from './send-reset-code.job';

/** What a reset code is for: a code for anything else never resets a password. */
export const RESET_PURPOSE = 'reset-password';

/**
 * Makes a password reset code and sends it by email or SMS. In the background, so asking for one
 * answers as fast for an account that exists as for one that does not. A code asked for again too
 * soon is not sent (the last one still works).
 */
@Injectable()
@HandlesJob(SEND_RESET_CODE)
export class SendResetCodeHandler implements JobHandler<SendResetCodeData> {
  private readonly logger = new Logger(SendResetCodeHandler.name);

  constructor(
    @Inject(AUTH_REPOSITORY) private readonly repo: IAuthRepository,
    private readonly otp: OtpChallenges,
    private readonly notifier: Notifier,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle({ userId, via }: SendResetCodeData, ctx: JobContext): Promise<void> {
    const person = await this.repo.findContact({ id: userId });
    const to = via === 'email' ? person?.email : person?.mobile;
    if (!person || !to) return;
    const issued = await this.otp.issue(to, RESET_PURPOSE, this.now());
    if (!issued.ok) return;
    const [sent] = await this.notifier.notify({
      templateKey: TEMPLATES.resetCode.key,
      recipient: {
        userId,
        locale: isLocale(person.locale) ? person.locale : 'ar',
        ...(via === 'email' ? { email: to } : { phone: to }),
      },
      vars: { code: issued.code },
      channels: [via],
    });
    if (sent?.status !== 'sent')
      this.logger.warn(`${ctx.name} #${ctx.id}: the ${via} was not sent (${sent?.reason ?? '-'})`);
  }
}
