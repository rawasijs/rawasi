import { hashKey } from '@tanstack/react-query';

/**
 * Whether two pieces of data say the same thing, whatever order their keys are in: what is kept as
 * JSON comes back from the database with its keys in an order of its own.
 */
export const sameData = (a: unknown, b: unknown) => hashKey([a]) === hashKey([b]);
