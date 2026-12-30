import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobContext, type JobHandler } from '@rawasi/nest-jobs';
import { CLOCK, type Clock } from '../../../common/clock';
import { problemOf, type ArticleProblem } from '../common/problems';
import { ArticleNotices } from '../notices';
import { ArticleWriter } from '../writer';
import {
  ARTICLES_REPOSITORY,
  type ArticleRow,
  type IArticlesRepository,
} from '../interfaces/articles.interface';
import { WRITE_ARTICLE, type WriteArticleData } from './articles.jobs';

/** Longer than any writing takes: one claimed before this was left by a process that stopped. */
export const CLAIM_MS = 25 * 60_000;
/** Reasons that may pass by themselves: tried again before anyone is told. */
const PASSING: readonly (ArticleProblem | null)[] = ['AI_PROVIDER_ERROR', null];
/** Reasons that are the idea's own: it is not taken up again tomorrow. */
const OF_THE_IDEA: readonly ArticleProblem[] = ['NOT_WRITTEN', 'SOURCE_UNREADABLE'];

@Injectable()
@HandlesJob(WRITE_ARTICLE)
export class WriteArticleHandler implements JobHandler<WriteArticleData> {
  private readonly logger = new Logger(WriteArticleHandler.name);

  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    private readonly writer: ArticleWriter,
    private readonly notices: ArticleNotices,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async handle({ articleId }: WriteArticleData, ctx: JobContext): Promise<void> {
    const now = this.now();
    // Written, removed, or in other hands: nothing to do.
    const article = await this.repo.claim(articleId, now, new Date(now.getTime() - CLAIM_MS));
    if (!article) return;
    let done: { waits: boolean; title: string };
    try {
      done = await this.writer.write(article);
    } catch (e) {
      const problem = problemOf(e);
      if (PASSING.includes(problem) && ctx.attempt < WRITE_ARTICLE.attempts) {
        await this.repo.release(articleId);
        throw e;
      }
      if (problem === null)
        this.logger.error(`${ctx.name}: ${e instanceof Error ? e.message : 'failed'}`);
      await this.giveUp(article, problem ?? 'STOPPED');
      return;
    }
    if (done.waits) await this.notices.waiting(articleId, done.title);
  }

  /** Ends it with its reason, and tells the team once a day why the plan wrote nothing. */
  async giveUp(article: Pick<ArticleRow, 'id' | 'day' | 'postId'>, problem: ArticleProblem) {
    await this.repo.failed(article.id, problem, {
      hasPost: article.postId !== null,
      keepIdea: OF_THE_IDEA.includes(problem),
    });
    if (article.day && !article.postId && !(await this.repo.failedToday(article.day, article.id)))
      await this.notices.stopped(article.id, problem);
  }
}
