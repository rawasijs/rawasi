import { Injectable } from '@nestjs/common';
import type { AdSignals, MarketingChannel } from '@rawasi/marketing';
import type { ConversionEvent } from '@rawasi/marketing/server';
import type { Locale } from '@rawasi/shared';
import { Prisma, type MarketingConversion } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { isUniqueViolation } from '../../../database/prisma-errors';
import { dayAt } from '../common/days';
import type {
  ConversionRow,
  IConversionsRepository,
  NewConversion,
} from './interfaces/conversions.repository.interface';
import { SUBJECTS } from './subjects';

const toRow = (c: MarketingConversion): ConversionRow => ({
  id: c.id,
  event: c.event as ConversionEvent,
  entityType: c.entityType,
  entityId: c.entityId,
  reference: c.reference,
  value: c.value === null ? null : Number(c.value),
  pageId: c.pageId,
  happenedAt: c.happenedAt,
  attribution: {
    channel: c.channel as MarketingChannel | null,
    utmSource: c.utmSource,
    utmMedium: c.utmMedium,
    utmCampaign: c.utmCampaign,
    utmTerm: c.utmTerm,
    utmContent: c.utmContent,
    referrer: c.referrer,
    landingPath: c.landingPath,
    adSignals: c.signals as AdSignals | null,
  },
});

@Injectable()
export class ConversionsRepository implements IConversionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async find(event: ConversionEvent, entityId: string, db: Db = this.prisma) {
    const found = await db.marketingConversion.findUnique({
      where: { event_entityId: { event, entityId } },
    });
    return found && toRow(found);
  }

  async findById(id: string, db: Db = this.prisma) {
    const found = await db.marketingConversion.findUnique({ where: { id } });
    return found && toRow(found);
  }

  async firstOf(entityId: string, db: Db = this.prisma) {
    const found = await db.marketingConversion.findFirst({
      where: { entityId },
      orderBy: [{ happenedAt: 'asc' }, { id: 'asc' }],
    });
    return found && toRow(found);
  }

  async create({ attribution, value, day, ...data }: NewConversion, db: Db = this.prisma) {
    const { adSignals, ...source } = attribution;
    try {
      return await db.marketingConversion.create({
        data: {
          ...data,
          ...source,
          signals: adSignals === null ? Prisma.DbNull : { ...adSignals },
          value: value === null ? null : BigInt(value),
          day: dayAt(day),
          // A message is deleted with what it was counted as: the inbox and the report agree.
          messageId: data.entityType === 'cms-messages' ? data.entityId : null,
        },
        select: { id: true },
      });
    } catch (e) {
      if (isUniqueViolation(e)) return null;
      throw e;
    }
  }

  async update(
    id: string,
    { reference, value }: { reference?: string | null; value?: number | null },
    db: Db = this.prisma,
  ) {
    await db.marketingConversion.update({
      where: { id },
      data: {
        ...(reference !== undefined ? { reference } : {}),
        ...(value !== undefined ? { value: value === null ? null : BigInt(value) } : {}),
      },
    });
  }

  async remove(event: ConversionEvent, entityId: string, db: Db = this.prisma) {
    await db.marketingConversion.deleteMany({ where: { event, entityId } });
  }

  async pageAt(locale: Locale, slug: string | null, db: Db = this.prisma) {
    // The home page is an Arabic page: the English home shows its translation.
    const home =
      locale === 'ar' ? { homeOf: { some: {} } } : { translationOf: { homeOf: { some: {} } } };
    const page = await db.cmsPage.findFirst({
      where: { locale, ...(slug === null ? home : { slug }) },
      select: { id: true },
    });
    return page?.id ?? null;
  }

  async subject(entityType: string, entityId: string, db: Db = this.prisma) {
    const read = SUBJECTS[entityType];
    // Nobody wrote its reader: told by what the visit left alone.
    return read ? read(db, entityId) : { name: null, phone: null, email: null };
  }
}
