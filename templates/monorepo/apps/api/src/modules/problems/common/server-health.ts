import { readFile, statfs } from 'node:fs/promises';

/** How the nightly backups are doing, as the backup service writes it (deploy/backup.sh). */
export interface BackupStatus {
  /** The last one that finished. */
  lastAt: Date | null;
  bytes: number;
  count: number;
  /** When one was last loaded into a database of its own, to know that it works. */
  restoreTriedAt: Date | null;
  /** Whether a copy goes off this server, and when the last one did. */
  offsite: boolean;
  offsiteAt: Date | null;
  /** What stopped the last one, if anything did. */
  error: BackupError | null;
}
export const BACKUP_ERRORS = ['database', 'files', 'restore', 'offsite'] as const;
export type BackupError = (typeof BACKUP_ERRORS)[number];

/** What the checks may find: each is a problem's `name`, worded in the apps and in the email. */
export const SERVER_PROBLEMS = {
  BACKUP_MISSING: 'BACKUP_MISSING',
  BACKUP_LATE: 'BACKUP_LATE',
  BACKUP_DATABASE: 'BACKUP_DATABASE',
  BACKUP_FILES: 'BACKUP_FILES',
  BACKUP_RESTORE: 'BACKUP_RESTORE',
  BACKUP_OFFSITE: 'BACKUP_OFFSITE',
  DISK_LOW: 'DISK_LOW',
} as const;
export type ServerProblem = (typeof SERVER_PROBLEMS)[keyof typeof SERVER_PROBLEMS];

const HOUR = 3_600_000;
/** One a day, and two hours for a big one to finish. */
export const BACKUP_LATE_AFTER = 26 * HOUR;
/** The part of the disk left, under which it is said. */
export const DISK_LOW_UNDER = 0.1;

const date = (v: unknown): Date | null => {
  const d = typeof v === 'string' ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};
const count = (v: unknown): number => (typeof v === 'number' && v > 0 ? v : 0);

/** The status as written; null when there is none yet, or it is not one. */
export function parseBackupStatus(text: string): BackupStatus | null {
  try {
    const s = JSON.parse(text) as Record<string, unknown> | null;
    if (typeof s !== 'object' || s === null) return null;
    return {
      lastAt: date(s.lastAt),
      bytes: count(s.bytes),
      count: count(s.count),
      restoreTriedAt: date(s.restoreTriedAt),
      offsite: s.offsite === true,
      offsiteAt: date(s.offsiteAt),
      error: BACKUP_ERRORS.find((e) => e === s.error) ?? null,
    };
  } catch {
    return null;
  }
}

export async function readBackupStatus(file: string): Promise<BackupStatus | null> {
  try {
    return parseBackupStatus(await readFile(file, 'utf8'));
  } catch {
    return null;
  }
}

/** What is wrong with the backups, if anything: what stopped the last one before how late it is. */
export function backupProblem(status: BackupStatus | null, now: Date): ServerProblem | null {
  if (!status) return SERVER_PROBLEMS.BACKUP_MISSING;
  const failed = {
    database: SERVER_PROBLEMS.BACKUP_DATABASE,
    files: SERVER_PROBLEMS.BACKUP_FILES,
    restore: SERVER_PROBLEMS.BACKUP_RESTORE,
    offsite: SERVER_PROBLEMS.BACKUP_OFFSITE,
  };
  if (status.error) return failed[status.error];
  if (!status.lastAt) return SERVER_PROBLEMS.BACKUP_MISSING;
  return now.getTime() - status.lastAt.getTime() > BACKUP_LATE_AFTER
    ? SERVER_PROBLEMS.BACKUP_LATE
    : null;
}

export interface Disk {
  free: number;
  total: number;
}

/** The disk `path` is on; null where it cannot be asked. */
export async function diskOf(path: string): Promise<Disk | null> {
  try {
    const s = await statfs(path);
    return { free: s.bavail * s.bsize, total: s.blocks * s.bsize };
  } catch {
    return null;
  }
}

export const isDiskLow = (disk: Disk | null): boolean =>
  disk !== null && disk.total > 0 && disk.free / disk.total < DISK_LOW_UNDER;
