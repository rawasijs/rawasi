import type { INestApplication } from '@nestjs/common';
import { JOB_QUEUE, type InlineJobQueue } from '@rawasi/nest-jobs';
import request from 'supertest';
import type { App } from 'supertest/types';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '../../src/generated/prisma';
import {
  APPROVALS,
  type IApprovals,
} from '../../src/modules/approvals/interfaces/approvals.interface';
import { APPROVALS_WAITING } from '../../src/modules/approvals/jobs/approvals.jobs';
import { DEFAULT_SCOPE } from '../../src/modules/approvals/scope';
import {
  addPerson,
  bearer,
  createTestApp,
  // rawasi:feature organizations
  OTHER_ORGANIZATION_ID,
  TEST_ORGANIZATION_ID,
  // rawasi:end organizations
  resetDatabase,
  sent,
  tokenFor,
  type ErrorBody,
} from './harness';

const URL = '/api/v1/approvals';
const TAKES_PART = ['approvals:view', 'approvals:create'];
type Row = { id: string; title: string; status: string; stepName: string | null };
type Detail = Row & {
  canDecide: boolean;
  canCancel: boolean;
  steps: {
    name: string;
    state: string;
    approvers: { name: string }[];
    decisions: { by: { name: string }; onBehalfOf: { name: string } | null; comment: string }[];
  }[];
};
type Listed = { data: Row[]; meta: { total: number } };

/** Requests that need others to agree: the path, the decisions, and whoever is away. */
describe('approvals', () => {
  const prisma = new PrismaClient();
  let app: INestApplication<App>;
  /** Their token and their id, by the name they are given here. */
  const who: Record<string, { token: string; id: string }> = {};
  const roles: Record<string, string> = {};
  /** Whose approvals they are: the organization's, where there are organizations. */
  const scope = [
    // rawasi:feature organizations
    TEST_ORGANIZATION_ID,
    // rawasi:end organizations
    DEFAULT_SCOPE,
  ][0]!;
  const http = () => request(app.getHttpServer());
  const as = (name: string) => bearer(who[name]!.token);
  const code = (res: { body: unknown }) => (res.body as ErrorBody).errors[0]!.code;

  const role = async (name: string, permissions: string[]) => {
    // rawasi:feature organizations
    if (scope) {
      const made = await prisma.organizationRole.create({
        data: { organizationId: TEST_ORGANIZATION_ID, name, permissions },
      });
      roles[name] = made.id;
      return;
    }
    // rawasi:end organizations
    roles[name] = (await prisma.role.create({ data: { name, permissions } })).id;
  };
  const person = async (name: string, roleName: string) => {
    const email = `${name}@example.com`;
    const { id } = await addPerson(prisma, email, {
      // rawasi:feature organizations
      ...(scope ? { roleId: roles[roleName] } : {}),
      // rawasi:end organizations
      ...(scope === DEFAULT_SCOPE ? { staffRoleId: roles[roleName] } : {}),
    });
    who[name] = { id, token: await tokenFor(app, prisma, email) };
  };
  const byRole = (name: string) => ({ type: 'role', id: roles[name] });
  const byName = (name: string) => ({ type: 'user', id: who[name]!.id });
  const makeType = async (body: Record<string, unknown>) =>
    (await http().post(`${URL}/types`).set(as('admin')).send(body).expect(201)).body as {
      id: string;
    };
  const ask = async (name: string, body: Record<string, unknown>) =>
    (await http().post(`${URL}/requests`).set(as(name)).send(body).expect(201)).body as Detail;
  const read = async (name: string, id: string) =>
    (await http().get(`${URL}/requests/${id}`).set(as(name)).expect(200)).body as Detail;
  const waiting = async (name: string) =>
    ((await http().get(`${URL}/requests?scope=waiting`).set(as(name)).expect(200)).body as Listed)
      .data;
  const decide = (name: string, id: string, decision = 'approve', comment?: string) =>
    http()
      .post(`${URL}/requests/${id}/decision`)
      .set(as(name))
      .send({ decision, ...(comment ? { comment } : {}) });
  const told = async (name: string, about: string) =>
    (await sent(app)).emails.filter(
      (m) => m.to === `${name}@example.com` && m.subject.includes(about),
    );

  let purchase: string;
  beforeAll(async () => {
    const seed = await resetDatabase(prisma);
    app = await createTestApp();
    who.admin = {
      id: seed.users.admin.id,
      token: await tokenFor(app, prisma, 'admin@example.com'),
    };
    await role('employees', TAKES_PART);
    await role('managers', TAKES_PART);
    await role('finance', [...TAKES_PART, 'approvals:view-all']);
    await person('sara', 'employees');
    await person('nasser', 'employees');
    await person('majed', 'managers');
    await person('huda', 'managers');
    await person('fahad', 'finance');
    purchase = (
      await makeType({
        name: 'طلب شراء',
        asksAmount: true,
        steps: [
          { name: 'المدير', approvers: [byRole('managers')] },
          { name: 'المالية', approvers: [byName('fahad')], above: 500_000 },
        ],
      })
    ).id;
  });
  afterAll(async () => {
    await app.close();
    await prisma.$disconnect();
  });

  it('goes from step to step, each told in turn, then whoever asked', async () => {
    const made = await ask('sara', { typeId: purchase, title: 'طابعة', amount: 900_000 });
    expect(made).toMatchObject({ status: 'pending', stepName: 'المدير', canDecide: false });
    expect(await told('majed', 'طابعة')).toHaveLength(1);
    expect(await told('huda', 'طابعة')).toHaveLength(1);
    expect(await told('fahad', 'طابعة')).toHaveLength(0);

    expect((await waiting('majed')).map((r) => r.id)).toEqual([made.id]);
    expect(await waiting('fahad')).toEqual([]);
    await decide('majed', made.id).expect(200);
    expect(await waiting('huda')).toEqual([]);
    expect(await told('fahad', 'طابعة')).toHaveLength(1);

    const done = (await decide('fahad', made.id, 'approve', 'من ميزانية يناير').expect(200))
      .body as Detail;
    expect(done.status).toBe('approved');
    expect(done.steps.map((s) => s.state)).toEqual(['done', 'done']);
    expect(done.steps[0]!.approvers).toMatchObject([{ name: 'managers' }]);
    expect(done.steps[1]!.decisions).toMatchObject([
      { by: { name: 'fahad' }, onBehalfOf: null, comment: 'من ميزانية يناير' },
    ]);
    expect(await told('sara', 'وُوفق عليه')).toHaveLength(1);
    expect(code(await decide('huda', made.id).expect(409))).toBe('APPROVAL_NOT_PENDING');
  });

  it('skips a step that is only for more, and ends where it is refused, with why', async () => {
    const made = await ask('sara', { typeId: purchase, title: 'ورق', amount: 20_000 });
    expect(made.steps).toHaveLength(1);
    await decide('majed', made.id, 'reject').expect(400);
    const over = (await decide('majed', made.id, 'reject', 'عندنا منه').expect(200)).body as Detail;
    expect(over).toMatchObject({ status: 'rejected', steps: [{ state: 'rejected' }] });
    expect((await told('sara', 'رُفض'))[0]!.text).toContain('عندنا منه');
  });

  it('is nobody’s to approve for themselves, nor for whoever is not on its path', async () => {
    const made = await ask('majed', { typeId: purchase, title: 'كرسي', amount: 30_000 });
    expect(await waiting('majed')).toEqual([]);
    expect(code(await decide('majed', made.id).expect(403))).toBe('APPROVAL_SELF');
    // Someone else’s request is not even seen; by finance it is, and not decided.
    await http().get(`${URL}/requests/${made.id}`).set(as('sara')).expect(404);
    await decide('sara', made.id).expect(404);
    expect(code(await decide('fahad', made.id).expect(403))).toBe('APPROVAL_NOT_ALLOWED');
    await http().get(`${URL}/requests?scope=all`).set(as('sara')).expect(403);
    const all = await http().get(`${URL}/requests?scope=all`).set(as('fahad')).expect(200);
    expect((all.body as Listed).data.map((r) => r.title)).toContain('كرسي');
    await http().post(`${URL}/requests/${made.id}/cancel`).set(as('huda')).expect(404);
    const gone = await http()
      .post(`${URL}/requests/${made.id}/cancel`)
      .set(as('majed'))
      .expect(200);
    expect((gone.body as Detail).status).toBe('cancelled');
    expect(await waiting('huda')).toEqual([]);
  });

  it('counts two of a step, and two who press at once', async () => {
    const both = await makeType({
      name: 'توظيف',
      steps: [{ name: 'المديران', approvers: [byRole('managers')], required: 2 }],
    });
    const made = await ask('sara', { typeId: both.id, title: 'مصمم' });
    const answers = await Promise.all([decide('majed', made.id), decide('huda', made.id)]);
    expect(answers.map((a) => a.status)).toEqual([200, 200]);
    expect((await read('sara', made.id)).status).toBe('approved');
    // One of the two cannot ask for it: the step could never be finished.
    const stuck = await http()
      .post(`${URL}/requests`)
      .set(as('majed'))
      .send({ typeId: both.id, title: 'محاسب' })
      .expect(409);
    expect(code(stuck)).toBe('APPROVAL_STEP_EMPTY');
    const again = await ask('sara', { typeId: both.id, title: 'مبرمج' });
    await decide('majed', again.id).expect(200);
    // It waits for the other alone.
    expect(await waiting('majed')).toEqual([]);
    expect(await waiting('huda')).toHaveLength(1);
    expect(code(await decide('majed', again.id).expect(409))).toBe('APPROVAL_ALREADY_DECIDED');
    await decide('huda', again.id).expect(200);
  });

  it('is decided by whoever stands in, and says for whom', async () => {
    const day = (n: number) =>
      new Date(Date.now() + 3 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
    const hand = (body: Record<string, unknown>) =>
      http().put(`${URL}/delegation`).set(as('fahad')).send(body);
    await hand({ delegateId: who.fahad!.id, startsOn: day(0), endsOn: day(3) }).expect(400);
    await hand({ delegateId: who.nasser!.id, startsOn: day(3), endsOn: day(0) }).expect(400);
    await hand({ delegateId: who.nasser!.id, startsOn: '2027-02-31', endsOn: day(3) }).expect(400);
    await hand({ delegateId: who.nasser!.id, startsOn: day(0), endsOn: day(3) }).expect(200);

    const made = await ask('sara', { typeId: purchase, title: 'سيارة', amount: 9_000_000 });
    await decide('huda', made.id).expect(200);
    expect(await told('nasser', 'سيارة')).toHaveLength(1);
    expect((await waiting('nasser')).map((r) => r.title)).toEqual(['سيارة']);
    await decide('nasser', made.id).expect(200);
    expect((await read('sara', made.id)).steps[1]!.decisions).toMatchObject([
      { by: { name: 'nasser' }, onBehalfOf: { name: 'fahad' } },
    ]);

    // Theirs is not theirs to approve in another's place either.
    const own = await ask('nasser', { typeId: purchase, title: 'لابتوب', amount: 700_000 });
    await decide('huda', own.id).expect(200);
    expect(await waiting('nasser')).toEqual([]);
    expect(code(await decide('nasser', own.id).expect(403))).toBe('APPROVAL_SELF');
    await http().delete(`${URL}/delegation`).set(as('fahad')).expect(204);
    await decide('fahad', own.id).expect(200);
  });

  it('tells each person in the morning how many wait for them', async () => {
    await prisma.approvalRequest.deleteMany();
    await ask('sara', { typeId: purchase, title: 'مكتب', amount: 50_000 });
    await ask('sara', { typeId: purchase, title: 'شاشة', amount: 50_000 });
    const jobs = app.get<InlineJobQueue>(JOB_QUEUE);
    await jobs.drain();
    await jobs.enqueue(APPROVALS_WAITING, {});
    expect((await told('majed', 'طلبات تنتظر'))[0]!.subject).toContain('2');
    expect(await told('sara', 'طلبات تنتظر')).toHaveLength(0);
    const counts = await http().get(`${URL}/counts`).set(as('majed')).expect(200);
    expect(counts.body).toEqual({ waiting: 2, mine: 0 });
  });

  it('refuses a path nobody could finish, and a name twice', async () => {
    const send = (body: Record<string, unknown>) =>
      http().post(`${URL}/types`).set(as('admin')).send(body);
    const steps = [{ name: 'أ', approvers: [byName('fahad')], required: 2 }];
    expect(code(await send({ name: 'سلفة', steps }).expect(400))).toBe('APPROVAL_STEP_EMPTY');
    await send({ name: 'سلفة', steps: [] }).expect(400);
    const nobody = [{ name: 'أ', approvers: [{ type: 'user', id: crypto.randomUUID() }] }];
    await send({ name: 'سلفة', steps: nobody }).expect(400);
    const fine = [{ name: 'أ', approvers: [byName('fahad')] }];
    expect(code(await send({ name: 'طلب شراء', steps: fine }).expect(409))).toBe('ALREADY_EXISTS');
    await send({ name: 'سلفة', kind: 'no-such', steps: fine }).expect(400);
    await http()
      .post(`${URL}/types`)
      .set(as('sara'))
      .send({ name: 'سلفة', steps: fine })
      .expect(403);
  });

  it('keeps what was asked for as it was, once its kind is changed or deleted', async () => {
    const type = await makeType({
      name: 'إجازة',
      steps: [{ name: 'المدير', approvers: [byRole('managers')] }],
    });
    const made = await ask('sara', { typeId: type.id, title: 'أسبوع' });
    await http()
      .patch(`${URL}/types/${type.id}`)
      .set(as('admin'))
      .send({ steps: [{ name: 'المالية', approvers: [byName('fahad')] }] })
      .expect(200);
    expect((await read('sara', made.id)).stepName).toBe('المدير');
    await http().delete(`${URL}/types/${type.id}`).set(as('admin')).expect(204);
    await decide('huda', made.id).expect(200);
    const active = await http().get(`${URL}/types?active=true`).set(as('sara')).expect(200);
    expect((active.body as { data: { name: string }[] }).data.map((t) => t.name)).not.toContain(
      'إجازة',
    );
  });

  it('lists who may be asked: the roles, then the people', async () => {
    const res = await http().get(`${URL}/approvers?limit=100`).set(as('admin')).expect(200);
    const { data, meta } = res.body as {
      data: { type: string; name: string }[];
      meta: { total: number };
    };
    expect(data).toHaveLength(meta.total);
    expect(data.map((a) => a.type)).toEqual(data.map((a) => a.type).sort());
    const found = await http().get(`${URL}/approvers?search=huda`).set(as('admin')).expect(200);
    expect((found.body as { data: unknown[] }).data).toMatchObject([
      { type: 'user', name: 'huda', note: 'managers' },
    ]);
  });

  it('is asked for by a module for its own record, once someone set its path', async () => {
    const approvals = app.get<IApprovals>(APPROVALS);
    const approved = vi.fn().mockResolvedValue(undefined);
    const rejected = vi.fn().mockResolvedValue(undefined);
    approvals.kind('test-refunds', {
      label: { ar: 'استرداد', en: 'Refund' },
      hasAmount: true,
      page: (id) => `/refunds/${id}`,
      ...{ approved, rejected },
    });
    const asked = (subjectId: string, amount: number) =>
      approvals.ask({
        ...{ scopeId: scope, kind: 'test-refunds', subjectId, amount },
        ...{ requesterId: who.sara!.id, title: 'استرداد 12' },
      });
    // Nobody has said it needs one.
    expect(await asked('r1', 90_000)).toBeNull();
    await makeType({
      ...{ name: 'الاستردادات', kind: 'test-refunds' },
      steps: [{ name: 'المالية', approvers: [byRole('finance')], above: 50_000 }],
    });
    expect(await asked('r1', 50_000)).toBeNull();
    const made = await asked('r1', 90_000);
    expect(await approvals.stateOf(scope, 'test-refunds', 'r1')).toMatchObject({
      status: 'pending',
    });
    expect(approved).not.toHaveBeenCalled();
    await decide('fahad', made!.id).expect(200);
    await app.get<InlineJobQueue>(JOB_QUEUE).drain();
    expect(approved).toHaveBeenCalledWith({
      ...{ scopeId: scope, subjectId: 'r1', requestId: made!.id, requesterId: who.sara!.id },
    });
    expect(rejected).not.toHaveBeenCalled();
    expect(await read('sara', made!.id)).toMatchObject({ page: '/refunds/r1' });
    await http()
      .post(`${URL}/requests`)
      .set(as('sara'))
      .send({
        typeId: (await prisma.approvalType.findFirstOrThrow({ where: { kind: 'test-refunds' } }))
          .id,
        title: 'بيدي',
      })
      .expect(400);
  });
  // rawasi:feature organizations

  it('is each organization’s own', async () => {
    const theirs = bearer(who.admin!.token, OTHER_ORGANIZATION_ID);
    const one = await prisma.approvalRequest.findFirstOrThrow();
    const list = await http().get(`${URL}/requests?scope=all`).set(theirs).expect(200);
    expect((list.body as Listed).meta.total).toBe(0);
    await http().get(`${URL}/requests/${one.id}`).set(theirs).expect(404);
    await http().get(`${URL}/types/${purchase}`).set(theirs).expect(404);
    await http()
      .post(`${URL}/requests`)
      .set(theirs)
      .send({ typeId: purchase, title: 'x', amount: 5 })
      .expect(400);
  });
  // rawasi:end organizations
});
