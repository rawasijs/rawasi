import { Inject, Injectable } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import { ArticleIdeas } from '../ideas';
import { ARTICLES_REPOSITORY, type IArticlesRepository } from '../interfaces/articles.interface';
import { READ_ARTICLE_SOURCE, type ReadArticleSourceData } from './articles.jobs';

@Injectable()
@HandlesJob(READ_ARTICLE_SOURCE)
export class ReadArticleSourceHandler implements JobHandler<ReadArticleSourceData> {
  constructor(
    @Inject(ARTICLES_REPOSITORY) private readonly repo: IArticlesRepository,
    private readonly ideas: ArticleIdeas,
  ) {}

  async handle({ sourceId }: ReadArticleSourceData): Promise<void> {
    const source = await this.repo.source(sourceId);
    if (source) await this.ideas.read(source);
  }
}
