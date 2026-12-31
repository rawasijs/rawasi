import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  backupProblem,
  diskOf,
  isDiskLow,
  parseBackupStatus,
  readBackupStatus,
} from '../common/server-health';

const NOW = new Date('2027-01-10T09:00:00Z');
/** As deploy/backup.sh writes it. */
const written = (over: Record<string, unknown> = {}) =>
  JSON.stringify({
    checkedAt: '2027-01-10T08:58:00Z',
    lastAt: '2027-01-10T00:01:00Z',
    bytes: 3215360,
    count: 11,
    restoreTriedAt: '2027-01-07T00:01:00Z',
    offsite: true,
    offsiteAt: '2027-01-10T00:02:00Z',
    error: null,
    ...over,
  });
const problem = (over: Record<string, unknown>) =>
  backupProblem(parseBackupStatus(written(over)), NOW);

describe('the backups', () => {
  it('are fine when last night’s finished', () => {
    expect(problem({})).toBeNull();
    expect(parseBackupStatus(written())).toMatchObject({
      lastAt: new Date('2027-01-10T00:01:00Z'),
      count: 11,
      offsite: true,
      error: null,
    });
  });

  it('are late after more than a day, and missing before the first', () => {
    expect(problem({ lastAt: '2027-01-09T00:01:00Z' })).toBe('BACKUP_LATE');
    expect(problem({ lastAt: null })).toBe('BACKUP_MISSING');
    expect(backupProblem(null, NOW)).toBe('BACKUP_MISSING');
  });

  it.each([
    ['database', 'BACKUP_DATABASE'],
    ['files', 'BACKUP_FILES'],
    ['restore', 'BACKUP_RESTORE'],
    ['offsite', 'BACKUP_OFFSITE'],
  ])('say what stopped the last one: %s', (error, code) => {
    expect(problem({ error })).toBe(code);
  });

  it('are unknown when the file is not one', async () => {
    expect(parseBackupStatus('{')).toBeNull();
    expect(parseBackupStatus('null')).toBeNull();
    const dir = mkdtempSync(join(tmpdir(), 'backup-status-'));
    expect(await readBackupStatus(join(dir, 'none.json'))).toBeNull();
    writeFileSync(join(dir, 'backup.json'), written());
    expect((await readBackupStatus(join(dir, 'backup.json')))?.count).toBe(11);
  });
});

describe('the disk', () => {
  it('is low under a tenth', () => {
    expect(isDiskLow({ free: 9, total: 100 })).toBe(true);
    expect(isDiskLow({ free: 10, total: 100 })).toBe(false);
    expect(isDiskLow(null)).toBe(false);
  });

  it('is read where the app runs, and unknown elsewhere', async () => {
    expect((await diskOf(process.cwd()))!.total).toBeGreaterThan(0);
    expect(await diskOf('/nowhere/at/all')).toBeNull();
  });
});
