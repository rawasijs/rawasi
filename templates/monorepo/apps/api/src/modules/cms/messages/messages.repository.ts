import { Injectable } from '@nestjs/common';
import { mobileSearchDigits } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { textList } from '../../../database/engine';
import { nameSearch } from '../../../database/name-search';
import { PrismaService, type Db } from '../../../database/prisma.service';
// rawasi:feature follow-ups
import { FOLLOW_UP_STATE } from '../../follow-ups/state';
// rawasi:end follow-ups
import type {
  ICmsMessagesRepository,
  NewCmsMessage,
} from './interfaces/messages.repository.interface';

// rawasi:feature marketing
/** Where whoever sent it came from, as the staff read it. */
const source = {
  channel: true,
  utmSource: true,
  utmMedium: true,
  utmCampaign: true,
  utmTerm: true,
  utmContent: true,
  referrer: true,
  landingPath: true,
} as const;
// rawasi:end marketing

/** What is read of a message: its page and its form by name, and nothing of what is kept only to search by. */
const read = {
  omit: { searchText: true, soundText: true, pageId: true, formId: true },
  include: {
    page: { select: { id: true, title: true } },
    form: { select: { id: true, name: true } },
    // rawasi:feature marketing
    source: { select: source },
    // rawasi:end marketing
    // rawasi:feature follow-ups
    followUp: { select: FOLLOW_UP_STATE },
    // rawasi:end follow-ups
  },
} as const;

@Injectable()
export class CmsMessagesRepository implements ICmsMessagesRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: Parameters<ICmsMessagesRepository['findPage']>[0], db: Db = this.prisma) {
    const digits = q.search ? mobileSearchDigits(q.search) : null;
    const where: Prisma.CmsMessageWhereInput = {
      ...(q.search
        ? {
            OR: [...nameSearch(q.search), ...(digits ? [{ mobile: { contains: digits } }] : [])],
          }
        : {}),
      ...(q.status === 'new' ? { readAt: null } : {}),
      ...(q.status === 'read' ? { readAt: { not: null } } : {}),
      ...(q.pageId ? { pageId: q.pageId } : {}),
      ...(q.formId ? { formId: q.formId } : {}),
      // rawasi:feature marketing
      ...(q.channel ? { source: { channel: q.channel } } : {}),
      // rawasi:end marketing
    };
    const [rows, total] = await Promise.all([
      db.cmsMessage.findMany({
        where,
        ...read,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.cmsMessage.count({ where }),
    ]);
    return { rows, total };
  }

  findById(id: string, db: Db = this.prisma) {
    return db.cmsMessage.findUnique({ where: { id }, ...read });
  }

  async hasPage(pageId: string, db: Db = this.prisma) {
    return (await db.cmsPage.count({ where: { id: pageId } })) > 0;
  }

  create(data: NewCmsMessage, db: Db = this.prisma) {
    return db.cmsMessage.create({ data, ...read });
  }

  setReadAt(id: string, readAt: Date | null, db: Db = this.prisma) {
    return db.cmsMessage.update({ where: { id }, data: { readAt }, ...read });
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.cmsMessage.delete({ where: { id } });
  }

  async notifyEmails(id: string, db: Db = this.prisma) {
    const message = await db.cmsMessage.findUnique({
      where: { id },
      select: { form: { select: { notifyEmails: true } } },
    });
    const own = textList(message?.form?.notifyEmails);
    if (own.length > 0) return own;
    const site = await db.cmsSettings.findFirst({ select: { email: true } });
    return site?.email ? [site.email] : [];
  }
}
