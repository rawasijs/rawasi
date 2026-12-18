import type { Principal } from '@rawasi/nest-auth';
import type { Paginated } from '@rawasi/shared';
import type {
  AssistantReplyDto,
  AssistantStatusDto,
  AssistantConversationDto,
  AssistantConversationSummaryDto,
  AssistantProposalResultDto,
} from '../dto/assistant.dto';

export const ASSISTANT_SERVICE = Symbol('ASSISTANT_SERVICE');

/** Who asks: the person, the scope they act in, what they may call, their request's headers. */
export interface AssistantCaller {
  principal: Principal;
  scopeId: string;
  can: (key: string) => boolean;
  headers: Record<string, string | string[] | undefined>;
  locale: string;
}

export interface IAssistantService {
  status(caller: AssistantCaller): Promise<AssistantStatusDto>;
  conversations(
    caller: AssistantCaller,
    q: { page: number; limit: number },
  ): Promise<Paginated<AssistantConversationSummaryDto>>;
  conversation(caller: AssistantCaller, id: string): Promise<AssistantConversationDto>;
  send(
    caller: AssistantCaller,
    conversationId: string | null,
    text: string,
  ): Promise<AssistantReplyDto>;
  confirm(
    caller: AssistantCaller,
    conversationId: string,
    proposalId: string,
  ): Promise<AssistantProposalResultDto>;
  dismiss(caller: AssistantCaller, conversationId: string): Promise<void>;
  remove(caller: AssistantCaller, id: string): Promise<void>;
}
