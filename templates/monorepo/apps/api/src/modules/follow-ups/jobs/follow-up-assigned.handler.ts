import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import { Notifier } from '@rawasi/notify';
import { formatCivilDate, isLocale } from '@rawasi/shared';
import { ENV, type Env } from '../../../config/env';
import { TEMPLATES } from '../../../notify/templates';
import {
  FOLLOW_UPS_REPOSITORY,
  type IFollowUpsRepository,
} from '../interfaces/follow-ups.repository.interface';
import { dayIn } from '../state';
import { SUBJECTS } from '../subjects';
import { FOLLOW_UP_ASSIGNED, type FollowUpAssignedData } from './follow-up.jobs';

/** Tells someone what they were given: nothing once it is another's, finished with or gone. */
@Injectable()
@HandlesJob(FOLLOW_UP_ASSIGNED)
export class FollowUpAssignedHandler implements JobHandler<FollowUpAssignedData> {
  constructor(
    @Inject(FOLLOW_UPS_REPOSITORY) private readonly repo: IFollowUpsRepository,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async handle({ followUpId, assigneeId }: FollowUpAssignedData): Promise<void> {
    const followUp = await this.repo.findById(followUpId);
    if (!followUp || followUp.doneAt || followUp.assignee?.id !== assigneeId) return;
    const { entityType, entityId, dueOn } = followUp;
    const [person, subject] = await Promise.all([
      this.repo.assignee(assigneeId, entityType),
      this.repo.subject(entityType, entityId),
    ]);
    const page = SUBJECTS[entityType]?.page(entityId);
    if (!person || !subject || !page) return;
    const locale = isLocale(person.locale) ? person.locale : 'ar';
    await this.notifier.notify({
      templateKey: TEMPLATES.followUpAssigned.key,
      recipient: { userId: person.id, email: person.email, locale },
      vars: {
        app: this.env.APP_NAME,
        name: subject.name,
        about: subject.about ?? '—',
        due: formatCivilDate(dueOn && dayIn(dueOn), locale),
        page,
        link: `${this.env.APP_URL.replace(/\/+$/, '')}${page}`,
      },
      subject: { type: entityType, id: entityId },
    });
  }
}
