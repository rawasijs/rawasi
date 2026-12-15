import { Prisma } from '@prisma/client';
import { formatSequence } from '@rawasi/shared';
import type { Db } from './db';

/** Gap-free document numbers per name and period, safe under concurrency (one row, atomic increment). */
export class PrismaSequences {
  constructor(private readonly db: Db) {}

  async next(name: string, period = ''): Promise<number> {
    const rows = await this.db.$queryRaw<{ value: bigint }[]>(Prisma.sql`
      INSERT INTO sequences (name, period, value) VALUES (${name}, ${period}, 1)
      ON CONFLICT (name, period) DO UPDATE SET value = sequences.value + 1
      RETURNING value`);
    return Number(rows[0]!.value);
  }

  /** `INV-2026-000123`. Call inside the transaction that creates the document, so a rollback returns the number. */
  async nextNumber(prefix: string, year: number, tx?: Db): Promise<string> {
    const n = await new PrismaSequences(tx ?? this.db).next(prefix, String(year));
    return formatSequence(prefix, n, { year });
  }
}
