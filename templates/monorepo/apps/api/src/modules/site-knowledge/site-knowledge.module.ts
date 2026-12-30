import { Module } from '@nestjs/common';
import { CmsModule } from '../cms/cms.module';
import { SITE_KNOWLEDGE_REPOSITORY } from './site-knowledge.interface';
import { SiteKnowledgeRepository } from './site-knowledge.repository';
import { SiteKnowledge } from './site-knowledge';

/** What the site publishes, for whatever answers or writes from it with the AI model. */
@Module({
  imports: [CmsModule],
  providers: [
    { provide: SITE_KNOWLEDGE_REPOSITORY, useClass: SiteKnowledgeRepository },
    SiteKnowledge,
  ],
  exports: [SiteKnowledge],
})
export class SiteKnowledgeModule {}
