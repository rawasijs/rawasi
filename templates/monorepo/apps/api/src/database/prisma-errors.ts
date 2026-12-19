import { Prisma } from '../generated/prisma';

/** A unique constraint refused the write (two requests racing past the service's own check). */
export const isUniqueViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/** A foreign key refused the write: deleting a record others point at, or pointing at none. */
export const isForeignKeyViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003';

/** The columns a unique index refused the write on (`'["locale","slug"]'`), or '' for another error. */
export const uniqueViolationFields = (e: unknown): string =>
  isUniqueViolation(e)
    ? JSON.stringify((e as Prisma.PrismaClientKnownRequestError).meta?.target ?? '')
    : '';

/**
 * A constraint refused a raw statement (`$executeRaw`): a record there already, or one pointed at
 * that is gone. Prisma gives those Postgres's own code (class 23).
 */
export const isRawConstraintViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError &&
  e.code === 'P2010' &&
  typeof e.meta?.code === 'string' &&
  e.meta.code.startsWith('23');
