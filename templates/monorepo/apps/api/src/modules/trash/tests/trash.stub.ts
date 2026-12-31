import { vi } from 'vitest';
import type { Db } from '../../../database/prisma.service';
import type { ITrash, Trashed } from '../interfaces/trash.interface';

/** The transaction a delete runs in, for `toHaveBeenCalledWith('id-1', TX)`. */
export const TX = { tx: true } as unknown as Db;

/** `TRASH` for a service's own test: what was kept, and the delete run at once. */
export function trashStub() {
  const kept: Trashed[] = [];
  return {
    kept,
    hooks: vi.fn<ITrash['hooks']>(),
    remove: vi.fn<ITrash['remove']>(async (record, remove) => {
      kept.push(record);
      await remove(TX);
    }),
  };
}
