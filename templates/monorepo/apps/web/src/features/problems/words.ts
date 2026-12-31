import type { Problem } from '@starter/api-types';
import type { Strings } from '@starter/strings';

type Codes = keyof Strings['problems']['codes'];

/** One of the server's own checks (`BACKUP_LATE`), which the app words itself; else undefined. */
export const codeOf = (p: Pick<Problem, 'source' | 'name'>): Codes | undefined =>
  p.source === 'backup' || p.source === 'server' ? (p.name as Codes) : undefined;
