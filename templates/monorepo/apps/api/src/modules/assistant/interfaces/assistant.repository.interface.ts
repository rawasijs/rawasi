import type { Prisma } from '../../../generated/prisma';

export const ASSISTANT_REPOSITORY = Symbol('ASSISTANT_REPOSITORY');

export interface ConversationRow {
  id: string;
  title: string;
  proposal: Prisma.JsonValue | null;
  updatedAt: Date;
}
export interface MessageRow {
  id: string;
  role: string;
  content: Prisma.JsonValue;
  createdAt: Date;
}

/** A person's conversations: every query names the person and the scope. */
export interface IAssistantRepository {
  list(
    userId: string,
    scopeId: string,
    q: { skip: number; take: number },
  ): Promise<{ rows: ConversationRow[]; total: number }>;
  find(userId: string, scopeId: string, id: string): Promise<ConversationRow | null>;
  create(userId: string, scopeId: string, title: string): Promise<ConversationRow>;
  messages(conversationId: string): Promise<MessageRow[]>;
  /** Adds the turns (from `at` on) and sets the proposal waiting (or none), in one transaction. */
  append(
    conversationId: string,
    turns: { role: string; content: Prisma.InputJsonValue }[],
    proposal: Prisma.InputJsonValue | null,
    at: Date,
  ): Promise<void>;
  /** Takes the proposal out of a conversation read as `row`; false when something changed it since. */
  takeProposal(row: ConversationRow): Promise<boolean>;
  delete(userId: string, scopeId: string, id: string): Promise<void>;
  used(scopeId: string, month: string): Promise<number>;
  spend(scopeId: string, month: string, input: number, output: number): Promise<void>;
}
