import { Module } from '@nestjs/common';
import { OutsideModule } from '../../common/outside.module';
import { AiModule } from '../ai/ai.module';
import { CmsModule } from '../cms/cms.module';
import { SiteKnowledgeModule } from '../site-knowledge/site-knowledge.module';
import { ArticlesController } from './articles.controller';
import { ArticlesRepository } from './articles.repository';
import { ArticlesService } from './articles.service';
import { ArticleIdeas } from './ideas';
import { ARTICLES_REPOSITORY, ARTICLES_SERVICE } from './interfaces/articles.interface';
import { PlanArticlesHandler } from './jobs/plan-articles.handler';
import { ReadArticleSourceHandler } from './jobs/read-article-source.handler';
import { WriteArticleHandler } from './jobs/write-article.handler';
import { ArticleNotices } from './notices';
import { ArticleWriter } from './writer';

/**
 * The site's articles, written by the AI model on the days of a plan, from the pages, the
 * links and the topics the team names: each is checked, then waits for a person (or goes out by
 * itself, where the plan says so and nothing is wrong with it).
 */
@Module({
  imports: [AiModule, CmsModule, SiteKnowledgeModule, OutsideModule],
  controllers: [ArticlesController],
  providers: [
    { provide: ARTICLES_REPOSITORY, useClass: ArticlesRepository },
    { provide: ARTICLES_SERVICE, useClass: ArticlesService },
    ArticleIdeas,
    ArticleWriter,
    ArticleNotices,
    PlanArticlesHandler,
    WriteArticleHandler,
    ReadArticleSourceHandler,
  ],
})
export class ArticlesModule {}
