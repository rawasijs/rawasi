import { Injectable } from '@nestjs/common';
import type { MarketingChannel } from '@rawasi/marketing';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../../../generated/prisma';
import { PrismaService, type Db } from '../../../database/prisma.service';
import { dayAt, dayIn } from '../common/days';
import type { MarketingSpendDto } from './dto/spend.dto';
import type {
  IMarketingSpendsRepository,
  SpendData,
} from './interfaces/spends.repository.interface';

const read = { omit: { searchText: true } } as const;
type Row = Prisma.MarketingSpendGetPayload<typeof read>;

const toDto = (row: Row): MarketingSpendDto => ({
  ...row,
  channel: row.channel as MarketingChannel,
  startsOn: dayIn(row.startsOn),
  endsOn: dayIn(row.endsOn),
  amount: Number(row.amount),
});

@Injectable()
export class MarketingSpendsRepository implements IMarketingSpendsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async findPage(q: Parameters<IMarketingSpendsRepository['findPage']>[0], db: Db = this.prisma) {
    const where: Prisma.MarketingSpendWhereInput = {
      ...(q.search ? { searchText: { contains: searchKey(q.search) } } : {}),
      ...(q.channel ? { channel: q.channel } : {}),
    };
    const [rows, total] = await Promise.all([
      db.marketingSpend.findMany({
        where,
        ...read,
        // The latest days first, whenever their bill was written down.
        orderBy: [{ endsOn: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        skip: q.skip,
        take: q.take,
      }),
      db.marketingSpend.count({ where }),
    ]);
    return { rows: rows.map(toDto), total };
  }

  async findById(id: string, db: Db = this.prisma) {
    const row = await db.marketingSpend.findUnique({ where: { id }, ...read });
    return row && toDto(row);
  }

  async create({ startsOn, endsOn, amount, ...data }: SpendData, db: Db = this.prisma) {
    return toDto(
      await db.marketingSpend.create({
        data: {
          ...data,
          startsOn: dayAt(startsOn),
          endsOn: dayAt(endsOn),
          amount: BigInt(amount),
        },
        ...read,
      }),
    );
  }

  async update(
    id: string,
    { startsOn, endsOn, amount, ...data }: Partial<SpendData>,
    db: Db = this.prisma,
  ) {
    return toDto(
      await db.marketingSpend.update({
        where: { id },
        data: {
          ...data,
          ...(startsOn !== undefined ? { startsOn: dayAt(startsOn) } : {}),
          ...(endsOn !== undefined ? { endsOn: dayAt(endsOn) } : {}),
          ...(amount !== undefined ? { amount: BigInt(amount) } : {}),
        },
        ...read,
      }),
    );
  }

  async delete(id: string, db: Db = this.prisma) {
    await db.marketingSpend.delete({ where: { id } });
  }
}
