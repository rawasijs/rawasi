import { randomBytes } from 'node:crypto';
import { defaultOrganizationRoles, ORGANIZATION_ROLE_NAMES } from '@rawasi/nest-organizations';
import { ArabicFaker } from '@rawasi/seed';
import { forMember, ORGANIZATION_KEYS } from '../../src/common/permissions';
import type { Demo, SignIn } from './index';
import { addAccounts } from './people';

/** How many people are in the administrator's own organization, and in each customer's. */
const OWN = 14;
const CUSTOMERS = [7, 5, 4, 6, 3, 5, 4, 6];

const DAY = 86_400_000;

/** The administrator's organization with its people, and a few customers with theirs. */
export async function fillOrganizations(demo: Demo): Promise<SignIn[]> {
  const { prisma, now, adminEmail } = demo;
  const faker = new ArabicFaker('organizations');
  const signIn: SignIn[] = [];
  const own = await prisma.membership.findFirst({
    where: { user: { email: adminEmail }, role: { isOwner: true } },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { organizationId: true, userId: true, organization: { select: { name: true } } },
  });
  if (own) {
    const size = { count: OWN, teams: 4, owned: true };
    const { email } = await addMembers(demo, faker, own.organizationId, size);
    signIn.push({ who: `${ORGANIZATION_ROLE_NAMES.ar.member}، ${own.organization.name}`, email });
    await prisma.invitation.createMany({
      data: faker.times(3, () => ({
        organizationId: own.organizationId,
        email: faker.email(),
        invitedById: own.userId,
        // The hash of no token anyone has: sending it again makes a new one.
        tokenHash: randomBytes(32).toString('hex'),
        sentAt: now,
        expiresAt: new Date(now.getTime() + 7 * DAY),
      })),
      skipDuplicates: true,
    });
  }

  const roles = defaultOrganizationRoles(ORGANIZATION_KEYS, {
    memberKeys: forMember,
    names: ORGANIZATION_ROLE_NAMES.ar,
  }).map(({ name, permissions, isOwner, isDefault }) => ({
    name,
    permissions,
    isOwner,
    isDefault,
  }));
  for (const [i, count] of CUSTOMERS.entries()) {
    const { name, crNumber, vatNumber } = faker.company();
    const createdAt = faker.instant(now, -180, -60);
    const { id } =
      (await prisma.organization.findFirst({ where: { crNumber } })) ??
      (await prisma.organization.create({
        data: {
          name,
          crNumber,
          vatNumber,
          // The last one is suspended.
          isActive: i < CUSTOMERS.length - 1,
          createdAt,
          roles: { create: roles },
        },
      }));
    const { email } = await addMembers(demo, faker, id, { count, teams: 2 });
    if (i === 0) signIn.push({ who: `${ORGANIZATION_ROLE_NAMES.ar.owner}، ${name}`, email });
  }
  return signIn;
}

/**
 * People in an organization, and its teams. The first is its owner, unless it has one (`owned`):
 * then just a member, as the rest are but for a manager in every five. Answers with the first.
 */
async function addMembers(
  demo: Demo,
  faker: ArabicFaker,
  organizationId: string,
  { count, teams, owned = false }: { count: number; teams: number; owned?: boolean },
) {
  const { prisma, now } = demo;
  const roles = await prisma.organizationRole.findMany({
    where: { organizationId },
    select: { id: true, isOwner: true, isDefault: true },
  });
  const owner = roles.find((r) => r.isOwner)!.id;
  const member = roles.find((r) => r.isDefault)?.id ?? owner;
  const manager = roles.find((r) => !r.isOwner && !r.isDefault)?.id ?? member;

  const accounts = await addAccounts(
    demo,
    faker,
    faker.times(count, () => faker.person()),
  );
  const ids = accounts.map((a) => a.id);
  await prisma.membership.createMany({
    data: ids.map((userId, i) => ({
      organizationId,
      userId,
      roleId: i === 0 && !owned ? owner : i % 5 === 1 ? manager : member,
      createdAt: faker.instant(now, -30, 0),
    })),
    skipDuplicates: true,
  });

  const names = faker.distinct(teams, () => faker.department());
  await prisma.team.createMany({
    data: names.map((name) => ({ organizationId, name })),
    skipDuplicates: true,
  });
  const [made, memberships] = await Promise.all([
    prisma.team.findMany({
      where: { organizationId, name: { in: names } },
      select: { id: true, name: true },
    }),
    prisma.membership.findMany({
      where: { organizationId, userId: { in: ids } },
      select: { id: true, userId: true },
    }),
  ]);
  await prisma.teamMember.createMany({
    data: names.flatMap((name) =>
      faker.sample(ids, faker.int(2, 5)).map((userId, i) => ({
        teamId: made.find((t) => t.name === name)!.id,
        membershipId: memberships.find((m) => m.userId === userId)!.id,
        isLead: i === 0,
      })),
    ),
    skipDuplicates: true,
  });
  return accounts[0]!;
}
