import { Injectable } from '@nestjs/common';
import { upserting } from '../../database/engine';
import { nameSearch } from '../../database/name-search';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';
import type { ListTaxInvoicesDto } from './dto/invoice.dto';
import type {
  IInvoicingRepository,
  InvoiceData,
  InvoiceRow,
  SellerChanges,
  SellerRow,
} from './interfaces/invoicing.repository.interface';

const INCLUDE = {
  corrects: { select: { id: true, number: true } },
  corrections: {
    select: { id: true, number: true, status: true, grandTotal: true },
    orderBy: { createdAt: 'asc' },
  },
} as const satisfies Prisma.InvoicingInvoiceInclude;

@Injectable()
export class InvoicingRepository implements IInvoicingRepository {
  constructor(private readonly prisma: PrismaService) {}

  issuing<T>(sellerId: string, work: (tx: Db) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM invoicing_sellers WHERE id = ${sellerId} FOR UPDATE`;
      return work(tx);
    });
  }

  seller(sellerId: string, tx: Db = this.prisma): Promise<SellerRow | null> {
    return tx.invoicingSeller.findUnique({ where: { id: sellerId } });
  }

  saveSeller(sellerId: string, changes: SellerChanges): Promise<SellerRow> {
    return upserting(() =>
      this.prisma.invoicingSeller.upsert({
        where: { id: sellerId },
        create: { id: sellerId, ...changes },
        update: changes,
      }),
    );
  }

  async list(
    sellerId: string,
    q: ListTaxInvoicesDto,
  ): Promise<{ rows: InvoiceRow[]; total: number }> {
    const search = q.search?.trim();
    const where: Prisma.InvoicingInvoiceWhereInput = {
      sellerId,
      ...(q.kind ? { kind: q.kind } : {}),
      ...(q.status ? { status: q.status } : {}),
      ...(q.zatcaStatus ? { zatcaStatus: q.zatcaStatus } : {}),
      ...(search ? { OR: nameSearch(search) } : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.invoicingInvoice.findMany({
        where,
        include: INCLUDE,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (q.page - 1) * q.limit,
        take: q.limit,
      }),
      this.prisma.invoicingInvoice.count({ where }),
    ]);
    return { rows, total };
  }

  find(sellerId: string, id: string, tx: Db = this.prisma): Promise<InvoiceRow | null> {
    return tx.invoicingInvoice.findFirst({ where: { id, sellerId }, include: INCLUDE });
  }

  create(sellerId: string, data: InvoiceData, tx: Db = this.prisma): Promise<InvoiceRow> {
    return tx.invoicingInvoice.create({ data: { ...data, sellerId }, include: INCLUDE });
  }

  async update(
    sellerId: string,
    id: string,
    data: Partial<InvoiceData>,
    tx: Db = this.prisma,
  ): Promise<InvoiceRow> {
    // The seller in the filter: an id of another seller's changes nothing.
    await tx.invoicingInvoice.updateMany({ where: { id, sellerId }, data });
    return tx.invoicingInvoice.findFirstOrThrow({ where: { id, sellerId }, include: INCLUDE });
  }

  async delete(sellerId: string, id: string, db: Db = this.prisma): Promise<void> {
    await db.invoicingInvoice.deleteMany({ where: { id, sellerId, status: 'draft' } });
  }

  async nextNumber(sellerId: string, series: string, period: string, tx: Db): Promise<number> {
    const row = await upserting(() =>
      tx.invoicingCounter.upsert({
        where: { sellerId_name_period: { sellerId, name: series, period } },
        create: { sellerId, name: series, period, value: 1 },
        update: { value: { increment: 1 } },
      }),
    );
    return row.value;
  }

  person(userId: string): Promise<{ id: string; email: string; locale: string } | null> {
    return this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      select: { id: true, email: true, locale: true },
    });
  }

  async lastSigned(
    sellerId: string,
    tx: Db,
  ): Promise<{ counter: number; invoiceHash: string | null } | null> {
    const last = await tx.invoicingInvoice.findFirst({
      where: { sellerId, zatcaCounter: { not: null } },
      orderBy: { zatcaCounter: 'desc' },
      select: { zatcaCounter: true, zatcaHash: true },
    });
    return last?.zatcaCounter ? { counter: last.zatcaCounter, invoiceHash: last.zatcaHash } : null;
  }
}
