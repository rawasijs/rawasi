import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, JOB_QUEUE, type JobHandler, type JobQueue } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import { blockedNow } from '../common/problems';
import { AiCalls } from '../../ai/ai-calls';
import { dayDue } from '../common/plan';
import { ARTICLES_REPOSITORY, type IArticlesRepository } from '../interfaces/articles.interface';
import { PLAN_ARTICLES, WRITE_ARTICLE } from './articles.jobs';
import { CLAIM_MS, WriteArticleHandler } from './write-article.handler';

/** An article asked for this long ago and still not done is given up. */
const GIVEN_UP_MS = 6 * 3_600_000;

@Injectable()
@HandlesJob(PLAN_ARTICLES)
export class PlanArticlesHandler implements JobHandler<Record<string, never>> {
  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    private readonly ai: AiCalls,
    private readonly writing: WriteArticleHandler,
    @Inject(JOB_QUEUE) private readonly jobs: JobQueue,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle(): Promise<void> {
    const now = this.now();
    await this.takeUp(now);
    const plan = await this.repo.plan();
    const day = dayDue(plan, now);
    if (!day) return;
    const blocked = blockedNow(await this.ai.status('articles'));
    const there = await this.repo.slots(day);
    // With no model, or the month spent: one is asked for, and its reason is told, once a day.
    const most = blocked ? Math.min(1, plan.perDay) : plan.perDay;
    for (let slot = 1; slot <= most; slot += 1) {
      if (there.includes(slot)) continue;
      const id = await this.repo.askPlanned(day, slot, now);
      if (id) await this.enqueue(id);
    }
  }

  /** Those a stopped process, or a lost queue, left halfway. */
  private async takeUp(now: Date) {
    for (const a of await this.repo.unfinished()) {
      const asked = now.getTime() - a.askedAt.getTime();
      const claimed = a.claimedAt ? now.getTime() - a.claimedAt.getTime() : Infinity;
      if (claimed < CLAIM_MS || asked < CLAIM_MS) continue;
      if (asked < GIVEN_UP_MS) await this.enqueue(a.id);
      else {
        const article = await this.repo.find(a.id);
        if (article) await this.writing.giveUp(article, 'STOPPED');
      }
    }
  }

  private enqueue(articleId: string) {
    return this.jobs.enqueue(WRITE_ARTICLE, { articleId }, { dedupeKey: articleId });
  }
}
