import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Controller, Get, Module, type INestApplication } from '@nestjs/common';
import { Public } from '@rawasi/nest-auth';
import {
  defineJob,
  HandlesJob,
  JOB_QUEUE,
  PermanentJobError,
  type InlineJobQueue,
  type JobHandler,
} from '@rawasi/nest-jobs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { ENV, type Env } from '../../src/config/env';
import { PrismaClient } from '../../src/generated/prisma';
import { PROBLEMS } from '../../src/modules/problems/interfaces/problems.interface';
import { WATCH_SERVER } from '../../src/modules/problems/jobs/watch-server.job';
import type { ProblemsRecorder } from '../../src/modules/problems/problems.recorder';
import { bearer, createTestApp, resetDatabase, sent, signIn } from './harness';

const URL = '/api/v1/platform/problems';
const DOOMED = defineJob<Record<string, never>>('test-doomed');

@Controller('test-problems')
class BrokenController {
  @Get(':id')
  @Public()
  broken() {
    throw new TypeError('Cannot read the invoice of sara@example.com');
  }
}
@HandlesJob(DOOMED)
class DoomedHandler implements JobHandler<Record<string, never>> {
  handle(): Promise<void> {
    return Promise.reject(new PermanentJobError('the printer is gone'));
  }
}
@Module({ controllers: [BrokenController], providers: [DoomedHandler] })
class BrokenModule {}

type Row = {
  id: string;
  source: string;
  place: string;
  name: string;
  message: string;
  count: number;
  stack?: string;
  resolvedBy: { name: string } | null;
};
type Listed = { data: Row[]; meta: { total: number } };

/** What breaks is kept once, the staff are told once, and again when it comes back. */
describe('problems', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  let admin: string;
  let member: string;
  const http = () => request(app.getHttpServer());
  const written = () => app.get<ProblemsRecorder>(PROBLEMS).flush();
  const list = async (query = '') =>
    (await http().get(`${URL}${query}`).set(bearer(admin)).expect(200)).body as Listed;
  const told = async () =>
    (await sent(app)).emails.filter(
      (m) => m.to === 'admin@example.com' && m.subject.startsWith('عطل في'),
    );
  const run = async (job: typeof DOOMED) => {
    const jobs = app.get<InlineJobQueue>(JOB_QUEUE);
    await jobs.enqueue(job, {});
    await jobs.drain();
  };

  beforeAll(async () => {
    await resetDatabase(prisma);
    app = await createTestApp((b) => b, [BrokenModule]);
    admin = (await signIn(app, 'admin@example.com')).accessToken;
    member = (await signIn(app, 'other@example.com')).accessToken;
  });
  beforeEach(async () => {
    await written();
    await prisma.problem.deleteMany();
    (await sent(app)).emails.length = 0;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('keeps an error of the API once, without what was sent, and tells the staff once', async () => {
    for (const id of ['1', '2', '3']) await http().get(`/api/v1/test-problems/${id}`).expect(500);
    await written();
    const { data } = await list();
    expect(data).toHaveLength(1);
    expect(data[0]).toMatchObject({
      source: 'api',
      place: 'GET /api/v1/test-problems/:id',
      name: 'TypeError',
      message: 'Cannot read the invoice of …@…',
      count: 3,
    });
    const one = (await http().get(`${URL}/${data[0]!.id}`).set(bearer(admin)).expect(200))
      .body as Row;
    expect(one.stack).toContain('BrokenController.broken');
    expect(one.stack).not.toContain('sara');
    expect(await told()).toHaveLength(1);
    expect((await told())[0]!.text).toContain(`/platform/problems/${data[0]!.id}`);
  });

  it('opens again, and tells again, one that comes back after it was resolved', async () => {
    await http().get('/api/v1/test-problems/1').expect(500);
    await written();
    const [{ id }] = (await list()).data as [Row];
    const resolved = (await http().post(`${URL}/${id}/resolve`).set(bearer(admin)).expect(200))
      .body as Row;
    expect(resolved.resolvedBy?.name).toBeTruthy();
    expect((await list()).meta.total).toBe(0);
    expect((await list('?state=resolved')).meta.total).toBe(1);

    await http().get('/api/v1/test-problems/1').expect(500);
    await written();
    expect((await list()).data).toMatchObject([{ id, count: 2, resolvedBy: null }]);
    expect(await told()).toHaveLength(2);
  });

  it('keeps a job that failed for good', async () => {
    await run(DOOMED);
    await written();
    expect((await list('?source=job')).data).toMatchObject([
      { place: 'test-doomed', message: 'the printer is gone', count: 1 },
    ]);
  });

  it('hears of a page that broke from whoever is signed in', async () => {
    const body = {
      path: '/members/4f0c2b52-6f10-4b6e-9d3a-0a1b2c3d4e5f',
      name: 'TypeError',
      message: 'x is undefined',
      stack: 'TypeError: x is undefined\n    at Members (https://app.example.com/assets/a.js:1:2)',
    };
    await http().post(`${URL}/pages`).send(body).expect(401);
    await http().post(`${URL}/pages`).set(bearer(member)).send(body).expect(204);
    await written();
    expect((await list('?source=web')).data).toMatchObject([{ place: '/members/:id' }]);
  });

  it('says when the backups stop, and is quiet again when they are back', async () => {
    const env = app.get<Env>(ENV);
    const file = join(mkdtempSync(join(tmpdir(), 'backup-')), 'backup.json');
    const status = (error: string | null) =>
      writeFileSync(
        file,
        JSON.stringify({
          lastAt: new Date().toISOString(),
          bytes: 5,
          count: 2,
          offsite: true,
          error,
        }),
      );
    const watch = () => run(WATCH_SERVER);
    env.BACKUP_STATUS_FILE = file;
    try {
      status('offsite');
      await watch();
      await watch();
      expect((await list()).data).toMatchObject([{ name: 'BACKUP_OFFSITE', count: 2 }]);
      expect(await told()).toHaveLength(1);
      status(null);
      await watch();
      expect((await list()).meta.total).toBe(0);
      const health = (await http().get(`${URL}/server`).set(bearer(admin)).expect(200)).body as {
        backup: { count: number };
      };
      expect(health).toMatchObject({ backups: true, backup: { count: 2, error: null } });
    } finally {
      env.BACKUP_STATUS_FILE = undefined;
    }
  });

  it('is for whoever may see them', async () => {
    await http().get(URL).set(bearer(member)).expect(403);
    await http().get(`${URL}/server`).set(bearer(member)).expect(403);
    await http().post(`${URL}/${crypto.randomUUID()}/resolve`).set(bearer(member)).expect(403);
    await http().get(`${URL}/${crypto.randomUUID()}`).set(bearer(admin)).expect(404);
  });
});
