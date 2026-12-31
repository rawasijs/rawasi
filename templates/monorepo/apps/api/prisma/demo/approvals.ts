import { randomUUID } from 'node:crypto';
import { cancel, decide, startApproval, type ApprovalRequest } from '@rawasi/approvals';
import { ArabicFaker } from '@rawasi/seed';
import type { Prisma, PrismaClient } from '../../src/generated/prisma';
import {
  actorOf,
  isApprover,
  ruleOf,
  stepsFor,
  turnsOf,
  type PathStep,
} from '../../src/modules/approvals/common/path';
import { DEFAULT_SCOPE } from '../../src/modules/approvals/scope';
import type { Demo } from './index';

const DAY = 86_400_000;
/** Halalas: over this the administrator agrees too. */
const LARGE = 500_000;

/** What is asked for, by kind: a title and, where it has one, an amount in riyals. */
const ASKED = {
  'طلب شراء': [
    ['طابعة لمكتب المبيعات', 1_850],
    ['شاشتان لقسم التصميم', 3_200],
    ['تجديد اشتراك برنامج المحاسبة', 6_900],
    ['كراسي لغرفة الاجتماعات', 8_400],
    ['ورق وأحبار لثلاثة أشهر', 740],
  ],
  إجازة: [
    ['إجازة أسبوع لظرف عائلي', null],
    ['يومان لمراجعة المستشفى', null],
    ['إجازة سنوية عشرة أيام', null],
  ],
  سلفة: [
    ['سلفة راتب شهر', 5_000],
    ['سلفة لرسوم دراسية', 9_000],
  ],
} as const;

interface Place {
  scopeId: string;
  people: { id: string; roleId: string | null }[];
}
/** Where the made-up requests are: among whom the administrator works. */
async function placeOf(prisma: PrismaClient, _adminId: string): Promise<Place | null> {
  // rawasi:feature organizations
  if (_adminId) {
    const own = await prisma.membership.findFirst({
      where: { userId: _adminId, role: { isOwner: true } },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { organizationId: true },
    });
    if (!own) return null;
    const members = await prisma.membership.findMany({
      where: { organizationId: own.organizationId, user: { isActive: true } },
      select: { userId: true, roleId: true },
      orderBy: { user: { email: 'asc' } },
    });
    return {
      scopeId: own.organizationId,
      people: members.map((m) => ({ id: m.userId, roleId: m.roleId })),
    };
  }
  // rawasi:end organizations
  const people = await prisma.user.findMany({
    where: { isActive: true, OR: [{ roleId: { not: null } }, { isAdmin: true }] },
    select: { id: true, roleId: true },
    orderBy: { email: 'asc' },
  });
  return { scopeId: DEFAULT_SCOPE, people };
}

/** The kinds of requests a team asks for, and some of each: waiting, agreed to, refused. */
export async function fillApprovals({ prisma, now, adminEmail }: Demo): Promise<void> {
  const admin = await prisma.user.findUnique({
    where: { email: adminEmail },
    select: { id: true, roleId: true },
  });
  if (!admin) return;
  const place = await placeOf(prisma, admin.id);
  if (!place) return;
  const { scopeId, people } = place;
  const team = people.filter((p) => p.id !== admin.id);
  if (team.length < 2 || (await prisma.approvalType.count({ where: { scopeId } })) > 0) return;

  const faker = new ArabicFaker('approvals');
  const [manager] = team;
  const direct: PathStep = {
    ...{ name: 'المدير المباشر', required: 1, above: null },
    approvers: [
      { type: 'user', id: manager!.id },
      { type: 'user', id: admin.id },
    ],
  };
  const top: PathStep = {
    ...{ name: 'المدير العام', required: 1, above: LARGE },
    approvers: [{ type: 'user', id: admin.id }],
  };
  for (const [name, asked] of Object.entries(ASKED)) {
    const asksAmount = asked[0][1] !== null;
    const path = asksAmount ? [direct, top] : [direct];
    const type = await prisma.approvalType.create({
      data: { scopeId, name, asksAmount, steps: path as unknown as Prisma.InputJsonValue },
    });
    for (const [title, riyals] of asked) {
      const amount = riyals === null ? null : riyals * 100;
      const requester = faker.pick(team.slice(1));
      const createdAt = faker.instant(now, -20, -1);
      let request: ApprovalRequest = startApproval({
        ...{ id: randomUUID(), subjectType: '', subjectId: '', requesterId: requester.id },
        createdAt,
        steps: stepsFor(path, amount).map((s) => ({
          ...{ name: s.name, required: s.required },
          approvers: s.approvers.map(ruleOf),
        })),
      });
      // Some still wait, one is taken back; the rest were agreed to or refused.
      const fate = faker.pick([
        'waits',
        'waits',
        'approve',
        'approve',
        'reject',
        'cancel',
      ] as const);
      let at = createdAt;
      while (fate !== 'waits' && request.status === 'pending') {
        at = new Date(Math.min(at.getTime() + DAY / 3, now.getTime()));
        if (fate === 'cancel') request = cancel(request, requester.id, at);
        else {
          const step = stepsFor(path, amount)[request.currentStep]!;
          const who = people.find((p) => p.id !== requester.id && isApprover(step.approvers, p));
          const comment = fate === 'reject' ? 'نؤجلها إلى الربع القادم.' : undefined;
          request = decide(request, actorOf(who!), fate, at, { comment }).request;
        }
      }
      const { subjectType: _t, subjectId: _s, steps, decisions, ...row } = request;
      await prisma.approvalRequest.create({
        data: {
          ...{ ...row, scopeId, typeId: type.id, typeName: name, title, amount },
          steps: steps as unknown as Prisma.InputJsonValue,
          decisions: decisions as unknown as Prisma.InputJsonValue,
          turns: { create: turnsOf(request).map((key) => ({ key })) },
        },
      });
    }
  }
}
