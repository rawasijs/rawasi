import { HttpStatus } from '@nestjs/common';
import type { SecretBox } from '@rawasi/server';
import {
  ZatcaError,
  ZatcaUnit,
  type FatooraApi,
  type ZatcaEnvironment,
  type ZatcaErrorCode,
  type ZatcaUnitRecord,
  type ZatcaUnitStore,
} from '@rawasi/zatca';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import type { Clock } from '../../common/clock';
import { upserting } from '../../database/engine';
import type { Db } from '../../database/prisma.service';
import type { Prisma } from '../../generated/prisma';

/**
 * A seller's ZATCA unit (one per seller, by its id): inject with `@Inject(ZATCA_UNITS)`. Inside a
 * transaction, give it too (`units(sellerId, tx)`): the unit is read through it.
 */
export const ZATCA_UNITS = Symbol('ZATCA_UNITS');
export type ZatcaUnits = (sellerId: string, tx?: Db) => ZatcaUnit;

/** The units' table (`zatca_units`): one row per unit, its key and secrets sealed already. */
export class PrismaZatcaUnitStore implements ZatcaUnitStore {
  constructor(private readonly db: Db) {}

  async load(unitId: string): Promise<ZatcaUnitRecord | null> {
    const row = await this.db.zatcaUnitRow.findUnique({ where: { id: unitId } });
    return row ? (row.record as unknown as ZatcaUnitRecord) : null;
  }

  async save(unitId: string, record: ZatcaUnitRecord): Promise<void> {
    const json = record as unknown as Prisma.InputJsonValue;
    await upserting(() =>
      this.db.zatcaUnitRow.upsert({
        where: { id: unitId },
        create: { id: unitId, record: json },
        update: { record: json },
      }),
    );
  }
}

/**
 * The units, their secrets sealed with ENCRYPTION_KEYS. `client` stands in for ZATCA in tests (or
 * points every environment at the developer portal).
 */
export function zatcaUnits(
  db: Db,
  secrets: SecretBox,
  now: Clock,
  client?: (environment: ZatcaEnvironment) => FatooraApi,
): ZatcaUnits {
  return (id, tx) =>
    new ZatcaUnit({
      id,
      store: new PrismaZatcaUnitStore(tx ?? db),
      secrets,
      now,
      ...(client ? { client } : {}),
    });
}

const STATUS: Record<ZatcaErrorCode, HttpStatus> = {
  ZATCA_DOCUMENT_INVALID: HttpStatus.UNPROCESSABLE_ENTITY,
  ZATCA_ENVIRONMENT: HttpStatus.BAD_REQUEST,
  ZATCA_TEST_FIRST: HttpStatus.CONFLICT,
  ZATCA_SELLER_INCOMPLETE: HttpStatus.UNPROCESSABLE_ENTITY,
  ZATCA_UNIT_INCOMPLETE: HttpStatus.UNPROCESSABLE_ENTITY,
  ZATCA_NOT_CONNECTED: HttpStatus.CONFLICT,
  ZATCA_COMPLIANCE_FAILED: HttpStatus.UNPROCESSABLE_ENTITY,
  ZATCA_REFUSED: HttpStatus.BAD_REQUEST,
  ZATCA_NO_PRODUCTION_TEST: HttpStatus.CONFLICT,
  ZATCA_NOT_LIVE: HttpStatus.CONFLICT,
};

/** Runs a ZATCA step, its refusals as the API's errors (their code, their `meta`). */
export async function zatcaStep<T>(step: () => Promise<T>): Promise<T> {
  try {
    return await step();
  } catch (e) {
    if (e instanceof ZatcaError)
      throw AppError.of(STATUS[e.code], ERROR_CODES[e.code], e.message, { meta: e.meta });
    throw e;
  }
}
