import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import { Prisma } from '../../generated/prisma';
import type {
  ConversationRow,
  IAssistantRepository,
  MessageRow,
} from './interfaces/assistant.repository.interface';

const SELECT = { id: true, title: true, proposal: true, updatedAt: true } as const;

@Injectable()
export class AssistantRepository implements IAssistantRepository {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, scopeId: string, q: { skip: number; take: number }) {
    const where = { userId, scopeId };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.assistantConversation.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
        select: SELECT,
      }),
      this.prisma.assistantConversation.count({ where }),
    ]);
    return { rows, total };
  }

  find(userId: string, scopeId: string, id: string): Promise<ConversationRow | null> {
    return this.prisma.assistantConversation.findFirst({
      where: { id, userId, scopeId },
      select: SELECT,
    });
  }

  create(userId: string, scopeId: string, title: string): Promise<ConversationRow> {
    return this.prisma.assistantConversation.create({
      data: { userId, scopeId, title },
      select: SELECT,
    });
  }

  messages(conversationId: string): Promise<MessageRow[]> {
    return this.prisma.assistantMessage.findMany({
      where: { conversationId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true, role: true, content: true, createdAt: true },
    });
  }

  async append(
    conversationId: string,
    turns: { role: string; content: Prisma.InputJsonValue }[],
    proposal: Prisma.InputJsonValue | null,
    at: Date,
  ): Promise<void> {
    // One millisecond apart: the order they are read back in is the order they were said.
    const start = at.getTime();
    await this.prisma.$transaction([
      ...turns.map((t, i) =>
        this.prisma.assistantMessage.create({
          data: { conversationId, ...t, createdAt: new Date(start + i) },
        }),
      ),
      this.prisma.assistantConversation.update({
        where: { id: conversationId },
        data: { proposal: proposal ?? Prisma.DbNull },
      }),
    ]);
  }

  async takeProposal(row: ConversationRow): Promise<boolean> {
    const { count } = await this.prisma.assistantConversation.updateMany({
      where: { id: row.id, updatedAt: row.updatedAt },
      // Later than it was, even within the same millisecond: a second Yes no longer finds it.
      data: {
        proposal: Prisma.DbNull,
        updatedAt: new Date(Math.max(Date.now(), row.updatedAt.getTime() + 1)),
      },
    });
    return count === 1;
  }

  async delete(userId: string, scopeId: string, id: string): Promise<void> {
    await this.prisma.assistantConversation.deleteMany({ where: { id, userId, scopeId } });
  }

  async used(scopeId: string, month: string): Promise<number> {
    const row = await this.prisma.assistantUsage.findUnique({
      where: { scopeId_month: { scopeId, month } },
    });
    return row ? row.inputTokens + row.outputTokens : 0;
  }

  async spend(scopeId: string, month: string, input: number, output: number): Promise<void> {
    await upserting(() =>
      this.prisma.assistantUsage.upsert({
        where: { scopeId_month: { scopeId, month } },
        create: { scopeId, month, inputTokens: input, outputTokens: output },
        update: { inputTokens: { increment: input }, outputTokens: { increment: output } },
      }),
    );
  }
}
