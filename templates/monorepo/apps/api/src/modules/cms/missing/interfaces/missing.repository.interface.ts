import type { Db } from '../../../../database/prisma.service';
import type { CmsMissingPath } from '../../../../generated/prisma';

export const CMS_MISSING_REPOSITORY = Symbol('CMS_MISSING_REPOSITORY');

export interface ICmsMissingRepository {
  /** The most asked for first. */
  findPage(
    q: { search?: string; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: CmsMissingPath[]; total: number }>;
  count(db?: Db): Promise<number>;
  /** Counts one more of an address already kept. False when it is not. */
  countAgain(path: string, referrer: string | null, at: Date, db?: Db): Promise<boolean>;
  add(path: string, referrer: string | null, at: Date, db?: Db): Promise<void>;
  /** Forgets the one asked for least, the longest ago. */
  dropLeast(db?: Db): Promise<void>;
  /** False when there was none. */
  delete(id: string, db?: Db): Promise<boolean>;
  deletePath(path: string, db?: Db): Promise<void>;
  /** Those nobody asked for since `at`: how many went. */
  deleteBefore(at: Date, db?: Db): Promise<number>;
}
