import type { ListQuery } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type { Visitor } from '@rawasi/server';
import type { ChatSettings } from '../chat-settings';
import type {
  AskChatDto,
  ChatAnswerDto,
  ChatListQueryDto,
  ChatRequestDto,
  ChatSettingsDto,
  ChatStatusDto,
  UpdateChatSettingsDto,
  VisitorChatDto,
  VisitorChatSummaryDto,
} from '../dto/visitor-chat.dto';

export const VISITOR_CHAT_REPOSITORY = Symbol('VISITOR_CHAT_REPOSITORY');
export const VISITOR_CHAT_SERVICE = Symbol('VISITOR_CHAT_SERVICE');

export interface NewChat {
  tokenHash: string;
  /** The visitor's address, hashed with the app's secret: to count by, and nothing more. */
  visitor: string;
  locale: Locale;
  page: string | null;
  title: string;
  at: Date;
}

export interface IVisitorChatRepository {
  settings(): Promise<ChatSettings>;
  saveSettings(settings: ChatSettings): Promise<void>;
  create(chat: NewChat): Promise<{ id: string }>;
  /** A chat its holder may still go on with. */
  find(
    id: string,
    tokenHash: string,
    since: Date,
  ): Promise<{ id: string; messageId: string | null } | null>;
  /** Counts one more question: how many it is, or null when the chat has no more. */
  takeQuestion(id: string, most: number, at: Date): Promise<number | null>;
  /** One more question of the day (Riyadh's) by `who`: how many that makes. */
  countQuestion(day: string, who: string): Promise<number>;
  /** The last turns, the oldest first. */
  history(id: string, last: number): Promise<{ role: string; text: string }[]>;
  add(
    id: string,
    turn: { question: string; answer: string; handedOver: boolean; at: Date },
  ): Promise<void>;
  /** The message a name and a mobile left in the chat became. */
  requested(id: string, messageId: string): Promise<void>;
  findPage(q: {
    search?: string;
    kind?: ChatListQueryDto['kind'];
    skip: number;
    take: number;
  }): Promise<{ rows: VisitorChatSummaryDto[]; total: number }>;
  findOne(id: string): Promise<VisitorChatDto | null>;
  delete(id: string): Promise<void>;
  /** Forgets the chats left before, and the days' counts; how many chats they were. */
  prune(before: { chats: Date; counts: Date }): Promise<number>;
}

export interface IVisitorChatService {
  /** What the site draws; none while it is off, has no model, or spent its month. */
  status(locale: Locale): Promise<ChatStatusDto>;
  ask(dto: AskChatDto, visitor: Visitor): Promise<ChatAnswerDto>;
  /** A name and a mobile left in the chat: a message like a form's. Its id. */
  request(
    dto: ChatRequestDto,
    // rawasi:feature marketing
    /** Whose it is, when the site's server says: the ad platforms match by it. */
    visitor?: Visitor | null,
    // rawasi:end marketing
  ): Promise<{ id: string }>;
  settings(): Promise<ChatSettingsDto>;
  saveSettings(dto: UpdateChatSettingsDto): Promise<ChatSettingsDto>;
  list(q: ListQuery<ChatListQueryDto>): Promise<Paginated<VisitorChatSummaryDto>>;
  get(id: string): Promise<VisitorChatDto>;
  remove(id: string): Promise<void>;
  prune(): Promise<number>;
}
