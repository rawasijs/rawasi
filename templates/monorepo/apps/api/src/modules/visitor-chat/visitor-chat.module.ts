import { Module } from '@nestjs/common';
import { AiModule } from '../ai/ai.module';
import { CmsModule } from '../cms/cms.module';
import { SiteKnowledgeModule } from '../site-knowledge/site-knowledge.module';
import { VISITOR_CHAT_REPOSITORY, VISITOR_CHAT_SERVICE } from './interfaces/visitor-chat.interface';
import { PruneVisitorChatsHandler } from './jobs/prune-visitor-chats.handler';
import { SiteChatController, VisitorChatController } from './visitor-chat.controller';
import { VisitorChatRepository } from './visitor-chat.repository';
import { VisitorChatService } from './visitor-chat.service';

/**
 * The site's chat with its visitors: answered by the AI model from what the site
 * publishes, and a name and a mobile left in it become a message in the team's list.
 */
@Module({
  imports: [AiModule, CmsModule, SiteKnowledgeModule],
  controllers: [SiteChatController, VisitorChatController],
  providers: [
    { provide: VISITOR_CHAT_REPOSITORY, useClass: VisitorChatRepository },
    { provide: VISITOR_CHAT_SERVICE, useClass: VisitorChatService },
    PruneVisitorChatsHandler,
  ],
})
export class VisitorChatModule {}
