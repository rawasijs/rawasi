import { ConflictException, InternalServerErrorException } from '@nestjs/common';
import type { Notifier } from '@rawasi/notify';
import type { JobContext } from '@rawasi/nest-jobs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import type { Env } from '../../../config/env';
import { serverProblem } from '../common/problem-of';
import type { IProblemsRepository } from '../interfaces/problems.interface';
import { WatchServerHandler } from '../jobs/watch-server.handler';
import { ProblemNotices } from '../problems.notices';
import { GATHER_MS, ProblemsRecorder } from '../problems.recorder';

const NOW = new Date('2027-01-10T09:00:00Z');
const ENV = { APP_URL: 'https://app.example.com/', APP_NAME: 'Acme' } as Env;
const AT = { status: 500, method: 'GET', route: '/api/v1/invoices/:id', requestId: 'r1' };
const found = (n: number) => ({
  id: `p${n}`,
  source: 'api',
  place: 'GET /api/v1/invoices/:id',
  name: 'TypeError',
  message: 'Cannot read it',
});

const repository = () => ({
  record: vi.fn<IProblemsRepository['record']>().mockResolvedValue(undefined),
  resolveSource: vi.fn().mockResolvedValue(undefined),
  takeUntold: vi.fn().mockResolvedValue([]),
  toldSince: vi.fn().mockResolvedValue(0),
  prune: vi.fn().mockResolvedValue(0),
  watchers: vi.fn().mockResolvedValue([
    { id: 'u1', email: 'a@example.com', locale: 'ar' },
    { id: 'u2', email: 'b@example.com', locale: 'en' },
  ]),
});

describe('ProblemsRecorder', () => {
  let repo: ReturnType<typeof repository>;
  let recorder: ProblemsRecorder;
  const tell = vi.fn().mockResolvedValue(undefined);

  beforeEach(() => {
    vi.useFakeTimers();
    repo = repository();
    recorder = new ProblemsRecorder(
      repo as unknown as IProblemsRepository,
      { tell } as unknown as ProblemNotices,
      () => NOW,
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    tell.mockClear();
  });

  it('writes the first at once, and those that follow together', async () => {
    const error = new TypeError('Cannot read it');
    for (let i = 0; i < 50; i += 1) recorder.request(error, { ...AT, requestId: `r${i}` });
    await vi.advanceTimersByTimeAsync(0);
    expect(repo.record).toHaveBeenCalledTimes(1);
    expect(repo.record.mock.calls[0]![1]).toBe(1);
    expect(tell).toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(GATHER_MS);
    expect(repo.record).toHaveBeenCalledTimes(2);
    expect(repo.record.mock.calls[1]).toMatchObject([
      { requestId: 'r49', place: 'GET /api/v1/invoices/:id' },
      49,
      NOW,
    ]);
  });

  it('writes what it counted before the API stops', async () => {
    recorder.request(new TypeError('x'), AT);
    recorder.request(new TypeError('x'), AT);
    await recorder.onModuleDestroy();
    expect(repo.record).toHaveBeenCalledTimes(2);
  });

  it('leaves out what was said on purpose', async () => {
    recorder.request(new ConflictException(), AT);
    recorder.request(AppError.of(502, ERROR_CODES.CONFLICT, 'The provider did not answer'), {
      ...AT,
      status: 502,
    });
    await recorder.flush();
    expect(repo.record).not.toHaveBeenCalled();
    recorder.request(new InternalServerErrorException(), AT);
    await recorder.flush();
    expect(repo.record).toHaveBeenCalledTimes(1);
  });

  it('keeps a job that failed for good, not one to be tried again', async () => {
    const run = {
      id: '1',
      name: 'send-invoice',
      attempt: 3,
      startedAt: NOW,
      durationMs: 5,
      requestId: 'r1',
      error: 'smtp is down',
      cause: new Error('smtp is down'),
    };
    recorder.job({ ...run, status: 'retrying' });
    recorder.job({ ...run, status: 'succeeded' });
    await recorder.flush();
    expect(repo.record).not.toHaveBeenCalled();
    recorder.job({ ...run, status: 'failed' });
    await recorder.flush();
    expect(repo.record.mock.calls[0]![0]).toMatchObject({
      source: 'job',
      place: 'send-invoice',
      message: 'smtp is down',
    });
  });

  it('never throws, even when the database is what broke', async () => {
    repo.record.mockRejectedValue(new Error('no database'));
    recorder.request(new TypeError('x'), AT);
    await expect(recorder.flush()).resolves.toBeUndefined();
  });
});

describe('ProblemNotices', () => {
  const notices = (repo: ReturnType<typeof repository>) => {
    const notify = vi.fn().mockResolvedValue([]);
    return {
      notify,
      told: new ProblemNotices(
        repo as unknown as IProblemsRepository,
        { notify } as unknown as Notifier,
        ENV,
        () => NOW,
      ),
    };
  };

  it('tells everyone who watches, each in their language', async () => {
    const repo = repository();
    repo.takeUntold.mockResolvedValue([found(1)]);
    const { told, notify } = notices(repo);
    await told.tell();
    expect(notify).toHaveBeenCalledTimes(2);
    expect(notify.mock.calls[0]![0]).toMatchObject({
      templateKey: 'problems.found',
      vars: {
        what: 'TypeError: Cannot read it',
        where: 'طلب GET /api/v1/invoices/:id',
        link: 'https://app.example.com/platform/problems/p1',
      },
    });
    expect(notify.mock.calls[1]![0]).toMatchObject({
      vars: { where: 'Request GET /api/v1/invoices/:id' },
    });
  });

  it('words what the server’s own checks found', async () => {
    const repo = repository();
    const { source, place, name, message } = serverProblem('backup', 'BACKUP_LATE');
    repo.takeUntold.mockResolvedValue([{ id: 'p1', source, place, name, message }]);
    const { told, notify } = notices(repo);
    await told.tell();
    expect(notify.mock.calls[0]![0]).toMatchObject({
      vars: { what: 'لم تؤخذ نسخة احتياطية منذ أكثر من يوم', where: 'النسخ الاحتياطي' },
    });
  });

  it('after five in an hour, leaves the rest to the hourly check, in one message', async () => {
    const repo = repository();
    repo.toldSince.mockResolvedValue(5);
    repo.takeUntold.mockResolvedValue([found(1), found(2), found(3)]);
    const { told, notify } = notices(repo);
    await told.tell();
    expect(repo.takeUntold).not.toHaveBeenCalled();
    await told.tell(true);
    expect(notify).toHaveBeenCalledTimes(2);
    expect(notify.mock.calls[0]![0]).toMatchObject({
      templateKey: 'problems.many',
      vars: { count: '3', link: 'https://app.example.com/platform/problems' },
    });
  });
});

describe('WatchServerHandler', () => {
  const run = async (env: Partial<Env>) => {
    const repo = repository();
    const tell = vi.fn().mockResolvedValue(undefined);
    await new WatchServerHandler(
      repo as unknown as IProblemsRepository,
      { tell } as unknown as ProblemNotices,
      { NODE_ENV: 'test', ...env } as Env,
      () => NOW,
    ).handle({}, {} as JobContext);
    return { repo, tell };
  };

  it('says the backups are missing where they should be taken', async () => {
    const { repo, tell } = await run({ BACKUP_STATUS_FILE: '/nowhere/backup.json' });
    expect(repo.record.mock.calls[0]![0]).toMatchObject({ name: 'BACKUP_MISSING' });
    // Any other problem of the backups is over: one is said at a time.
    expect(repo.resolveSource).toHaveBeenCalledWith('backup', 'BACKUP_MISSING', NOW);
    expect(tell).toHaveBeenCalledWith(true);
  });

  it('asks nothing of the backups where the server takes none, and forgets the old', async () => {
    const { repo } = await run({});
    expect(repo.record).not.toHaveBeenCalled();
    expect(repo.prune).toHaveBeenCalledWith(new Date('2026-10-12T09:00:00Z'));
  });
});
