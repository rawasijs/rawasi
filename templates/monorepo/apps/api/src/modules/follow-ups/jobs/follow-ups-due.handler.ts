import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { businessToday, isLocale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../../common/clock';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import {
  FOLLOW_UPS_REPOSITORY,
  type IFollowUpsRepository,
} from '../interfaces/follow-ups.repository.interface';
import { FOLLOW_UPS_DUE } from './follow-up.jobs';

/** One notice a person, with how many wait for them today: nobody with nothing to do is told. */
@Injectable()
@HandlesJob(FOLLOW_UPS_DUE)
export class FollowUpsDueHandler implements JobHandler<Record<string, never>> {
  constructor(
    @Inject(FOLLOW_UPS_REPOSITORY) private readonly repo: IFollowUpsRepository,
    private readonly notifier: Notifier,
    @Inject(CLOCK) private readonly now: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle(): Promise<void> {
    for (const { person, due, late } of await this.repo.dueBy(businessToday(this.now())))
      await this.notifier.notify({
        templateKey: TEMPLATES.followUpsDue.key,
        recipient: {
          userId: person.id,
          email: person.email,
          locale: isLocale(person.locale) ? person.locale : 'ar',
        },
        vars: {
          app: this.env.APP_NAME,
          ...{ due, late },
          link: `${this.env.APP_URL.replace(/\/+$/, '')}/follow-ups`,
        },
      });
  }
}
