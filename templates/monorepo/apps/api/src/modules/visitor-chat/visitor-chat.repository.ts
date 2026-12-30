import { Injectable } from '@nestjs/common';
import { searchKey } from '@rawasi/shared';
import { upserting } from '../../database/engine';
import { PrismaService } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import { asJson } from '../cms/common/content';
import { readChatSettings, type ChatSettings } from './chat-settings';
import type { IVisitorChatRepository, NewChat } from './interfaces/visitor-chat.interface';

/** One row: the site has one chat. */
const ID = 'site';

const summary = {
  id: true,
  title: true,
  locale: true,
  page: true,
  questions: true,
  handedOver: true,
  message: { select: { id: true, name: true } },
  createdAt: true,
  lastAt: true,
} as const;

@Injectable()
export class VisitorChatRepository implements IVisitorChatRepository {
  constructor(private readonly prisma: PrismaService) {}

  async settings() {
    const row = await this.prisma.visitorChatSettings.findUnique({ where: { id: ID } });
    return readChatSettings(row?.settings);
  }

  async saveSettings(settings: ChatSettings) {
    const data = { settings: asJson(settings) };
    await upserting(() =>
      this.prisma.visitorChatSettings.upsert({
        where: { id: ID },
        create: { id: ID, ...data },
        update: data,
      }),
    );
  }

  create({ at, ...chat }: NewChat) {
    return this.prisma.visitorChat.create({
      data: { ...chat, createdAt: at, lastAt: at },
      select: { id: true },
    });
  }

  find(id: string, tokenHash: string, since: Date) {
    return this.prisma.visitorChat.findFirst({
      where: { id, tokenHash, lastAt: { gte: since } },
      select: { id: true, messageId: true },
    });
  }

  async takeQuestion(id: string, most: number, at: Date) {
    const { count } = await this.prisma.visitorChat.updateMany({
      where: { id, questions: { lt: most } },
      data: { questions: { increment: 1 }, lastAt: at },
    });
    if (count === 0) return null;
    const row = await this.prisma.visitorChat.findUniqueOrThrow({
      where: { id },
      select: { questions: true },
    });
    return row.questions;
  }

  async countQuestion(day: string, who: string) {
    const key = { day: new Date(`${day}T00:00:00Z`), who };
    const { questions } = await upserting(() =>
      this.prisma.visitorChatCount.upsert({
        where: { day_who: key },
        create: { ...key, questions: 1 },
        update: { questions: { increment: 1 } },
        select: { questions: true },
      }),
    );
    return questions;
  }

  async history(id: string, last: number) {
    const rows = await this.prisma.visitorChatMessage.findMany({
      where: { chatId: id },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: last,
      select: { role: true, text: true },
    });
    return rows.reverse();
  }

  async add(id: string, m: { question: string; answer: string; handedOver: boolean; at: Date }) {
    await this.prisma.$transaction([
      this.prisma.visitorChatMessage.createMany({
        data: [
          { chatId: id, role: 'visitor', text: m.question, createdAt: m.at },
          // A moment after, so the two stay in order.
          {
            chatId: id,
            role: 'assistant',
            text: m.answer,
            createdAt: new Date(m.at.getTime() + 1),
          },
        ],
      }),
      this.prisma.visitorChat.update({
        where: { id },
        data: { lastAt: m.at, ...(m.handedOver ? { handedOver: true } : {}) },
      }),
    ]);
  }

  async requested(id: string, messageId: string) {
    await this.prisma.visitorChat.update({ where: { id }, data: { messageId } });
  }

  async findPage(q: {
    search?: string;
    kind?: 'requested' | 'handedOver';
    skip: number;
    take: number;
  }) {
    const where: Prisma.VisitorChatWhereInput = {
      // One whose first question was never answered has nothing to read.
      messages: q.search
        ? { some: { searchText: { contains: searchKey(q.search) } } }
        : { some: {} },
      ...(q.kind === 'handedOver' ? { handedOver: true } : {}),
      ...(q.kind === 'requested' ? { messageId: { not: null } } : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.visitorChat.findMany({
        where,
        select: summary,
        orderBy: [{ lastAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.visitorChat.count({ where }),
    ]);
    return { rows, total };
  }

  findOne(id: string) {
    return this.prisma.visitorChat.findUnique({
      where: { id },
      select: {
        ...summary,
        messages: {
          select: { id: true, role: true, text: true, createdAt: true },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        },
      },
    });
  }

  async delete(id: string) {
    await this.prisma.visitorChat.delete({ where: { id } });
  }

  async prune(before: { chats: Date; counts: Date }) {
    await this.prisma.visitorChatCount.deleteMany({ where: { day: { lt: before.counts } } });
    const { count } = await this.prisma.visitorChat.deleteMany({
      where: { lastAt: { lt: before.chats } },
    });
    return count;
  }
}
