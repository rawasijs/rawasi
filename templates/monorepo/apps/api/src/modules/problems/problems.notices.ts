import { Inject, Injectable } from '@nestjs/common';
import { Notifier } from '@rawasi/notify';
import { isLocale, type Locale } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { ENV, type Env } from '../../config/env';
import { TEMPLATES } from '../../notify/templates';
import { whatOf, whereOf } from './common/words';
import { PROBLEMS_REPOSITORY, type IProblemsRepository } from './interfaces/problems.interface';

/** Told one by one up to this many an hour; the rest wait for the hourly check, together. */
export const TOLD_AN_HOUR = 5;
const HOUR = 3_600_000;

/** Tells the staff who may see the problems: once for each, and again if it comes back. */
@Injectable()
export class ProblemNotices {
  constructor(
    @Inject(PROBLEMS_REPOSITORY) private readonly repo: IProblemsRepository,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  /** What nobody was told of yet. `waited`: the hourly check, which tells of whatever is left. */
  async tell(waited = false): Promise<void> {
    const now = this.now();
    if (!waited && (await this.repo.toldSince(new Date(now.getTime() - HOUR))) >= TOLD_AN_HOUR)
      return;
    const problems = await this.repo.takeUntold(now);
    const [first] = problems;
    if (!first) return;
    const base = `${this.env.APP_URL.replace(/\/+$/, '')}/platform/problems`;
    const one = problems.length === 1;
    for (const person of await this.repo.watchers()) {
      const locale: Locale = isLocale(person.locale) ? person.locale : 'ar';
      await this.notifier.notify({
        templateKey: one ? TEMPLATES.problemFound.key : TEMPLATES.problemsFound.key,
        recipient: { userId: person.id, email: person.email, locale },
        vars: {
          app: this.env.APP_NAME,
          count: String(problems.length),
          what: whatOf(first, locale),
          where: whereOf(first, locale),
          page: one ? `/${first.id}` : '',
          link: one ? `${base}/${first.id}` : base,
        },
        subject: { type: 'problems', id: first.id },
      });
    }
  }
}
