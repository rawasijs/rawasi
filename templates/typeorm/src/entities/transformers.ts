import type { ValueTransformer } from 'typeorm';

/** Halalas in BIGINT columns: pg returns strings; the packages work in numbers. */
export const bigintToNumber: ValueTransformer = {
  to: (v: number | null | undefined) => v,
  from: (v: string | null) => (v === null ? null : Number(v)),
};

/** What a jsonb column holds: an object or an array (kept shallow so TypeORM's types stay finite). */
export type JsonValue = object;

/** Values from the packages are `unknown`; they are plain JSON objects or arrays by construction. */
export const asJson = (v: unknown): JsonValue | null => (v === undefined || v === null ? null : v);
