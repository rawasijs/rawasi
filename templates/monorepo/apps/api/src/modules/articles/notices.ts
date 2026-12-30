import { Inject, Injectable } from '@nestjs/common';
import { Notifier } from '@rawasi/notify';
import { isLocale, type Locale } from '@rawasi/shared';
import { PERMISSIONS } from '../../common/permissions';
import { ENV, type Env } from '../../config/env';
import { TEMPLATES } from '../../notify/templates';
import { ARTICLES_REPOSITORY, type IArticlesRepository } from './interfaces/articles.interface';
import { PROBLEM_WORDS, type ArticleProblem } from './common/problems';

/** What the team is told: an article to decide on, and why none came. */
@Injectable()
export class ArticleNotices {
  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** To whoever may publish it. */
  waiting(articleId: string, title: string): Promise<void> {
    const keys = [PERMISSIONS.cmsArticles.view, PERMISSIONS.cmsPosts.publish];
    return this.tell(
      keys,
      TEMPLATES.articleWaiting.key,
      articleId,
      () => ({ articleId, title }),
      `/${articleId}`,
    );
  }

  /** To whoever sets the plan. */
  stopped(articleId: string, problem: ArticleProblem): Promise<void> {
    const keys = [PERMISSIONS.cmsArticles.view, PERMISSIONS.cmsArticles.update];
    return this.tell(
      keys,
      TEMPLATES.articlesStopped.key,
      articleId,
      (locale) => ({
        reason: PROBLEM_WORDS[problem][locale],
      }),
      '',
    );
  }

  private async tell(
    keys: string[],
    templateKey: string,
    id: string,
    vars: (locale: Locale) => Record<string, string>,
    page: string,
  ) {
    for (const person of await this.repo.holders(keys)) {
      const locale: Locale = isLocale(person.locale) ? person.locale : 'ar';
      await this.notifier.notify({
        templateKey,
        recipient: { userId: person.id, email: person.email, locale },
        vars: {
          ...vars(locale),
          app: this.env.APP_NAME,
          link: `${this.env.APP_URL.replace(/\/+$/, '')}/cms/articles${page}`,
        },
        subject: { type: 'cms-articles', id },
      });
    }
  }
}
