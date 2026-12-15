import { Prisma } from '../generated/prisma';

/** A unique constraint refused the write (two requests racing past the service's own check). */
export const isUniqueViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002';

/** A foreign key refused the write: deleting a record others point at, or pointing at none. */
export const isForeignKeyViolation = (e: unknown): boolean =>
  e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2003';
