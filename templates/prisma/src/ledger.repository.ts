import type { PrismaClient } from '@prisma/client';
import {
  trialBalance,
  validateEntry,
  type AccountType,
  type JournalLine,
} from '@rawasi/accounting';

export class LedgerEntryError extends Error {
  constructor(readonly problems: string[]) {
    super(problems.join('; '));
    this.name = 'LedgerEntryError';
  }
}

export class PrismaLedger {
  constructor(private readonly db: PrismaClient) {}

  /** Posts a balanced entry (checked by @rawasi/accounting) in one transaction. */
  async post(input: {
    date: string;
    memo?: string;
    reference?: string;
    createdBy: string;
    lines: JournalLine[];
    reversalOf?: string;
  }): Promise<string> {
    const problems = validateEntry(input.lines);
    if (problems.length) throw new LedgerEntryError(problems);
    const entry = await this.db.journalEntry.create({
      data: {
        date: new Date(`${input.date}T00:00:00Z`),
        memo: input.memo ?? null,
        reference: input.reference ?? null,
        reversalOf: input.reversalOf ?? null,
        createdBy: input.createdBy,
        lines: {
          create: input.lines.map((l) => ({
            accountId: l.accountId,
            debit: BigInt(l.debit),
            credit: BigInt(l.credit),
            memo: l.memo ?? null,
          })),
        },
      },
      select: { id: true },
    });
    return entry.id;
  }

  /** Trial balance up to a date (exclusive), summed in the database. */
  async trialBalance(before: string) {
    const sums = await this.db.journalLine.groupBy({
      by: ['accountId'],
      where: { entry: { date: { lt: new Date(`${before}T00:00:00Z`) } } },
      _sum: { debit: true, credit: true },
    });
    const accounts = await this.db.ledgerAccount.findMany({
      where: { id: { in: sums.map((s) => s.accountId) } },
      select: { id: true, type: true },
    });
    return trialBalance(
      sums.map((s) => ({
        accountId: s.accountId,
        debit: Number(s._sum.debit ?? 0n),
        credit: Number(s._sum.credit ?? 0n),
      })),
      new Map(accounts.map((a) => [a.id, a.type as AccountType])),
    );
  }
}
