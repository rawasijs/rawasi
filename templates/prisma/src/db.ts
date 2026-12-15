import type { Prisma, PrismaClient } from '@prisma/client';

/** The client or a transaction (`prisma.$transaction(async (tx) => …)`): every repository accepts both. */
export type Db = PrismaClient | Prisma.TransactionClient;

/** Halalas live in BigInt columns; the packages work in numbers (safe up to 90 trillion SAR). */
export const toNumber = (v: bigint | number): number => Number(v);
