import { Inject, Injectable, Logger } from '@nestjs/common';
import { HandlesJob, type JobHandler } from '@rawasi/nest-jobs';
import {
  VISITOR_CHAT_SERVICE,
  type IVisitorChatService,
} from '../interfaces/visitor-chat.interface';
import { PRUNE_VISITOR_CHATS } from './prune-visitor-chats.job';

@Injectable()
@HandlesJob(PRUNE_VISITOR_CHATS)
export class PruneVisitorChatsHandler implements JobHandler<Record<string, never>> {
  private readonly logger = new Logger(PruneVisitorChatsHandler.name);

  constructor(@Inject(VISITOR_CHAT_SERVICE) private readonly chat: IVisitorChatService) {}

  async handle(): Promise<void> {
    const gone = await this.chat.prune();
    if (gone > 0) this.logger.log(`Visitors' chats forgotten: rows=${gone}`);
  }
}
