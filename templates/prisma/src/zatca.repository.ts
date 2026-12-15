import type { Prisma } from '@prisma/client';
import type { ZatcaUnitRecord, ZatcaUnitStore } from '@rawasi/zatca';
import type { Db } from './db';

/** Implements `@rawasi/zatca`'s unit store: one row per solution unit, its secrets already sealed. */
export class PrismaZatcaUnitStore implements ZatcaUnitStore {
  constructor(private readonly db: Db) {}

  async load(unitId: string): Promise<ZatcaUnitRecord | null> {
    const row = await this.db.zatcaUnitRow.findUnique({ where: { id: unitId } });
    return row ? (row.record as unknown as ZatcaUnitRecord) : null;
  }

  async save(unitId: string, record: ZatcaUnitRecord): Promise<void> {
    const json = record as unknown as Prisma.InputJsonValue;
    await this.db.zatcaUnitRow.upsert({
      where: { id: unitId },
      create: { id: unitId, record: json },
      update: { record: json },
    });
  }
}
