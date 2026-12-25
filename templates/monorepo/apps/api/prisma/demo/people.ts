import { ArabicFaker, type Person } from '@rawasi/seed';
import { PERMISSION_KEYS } from '../../src/common/permissions';
import type { Demo, SignIn } from './index';
// rawasi:feature cms

/** The staff role whose people write the site. */
export const EDITORS = 'محرر المحتوى';
// rawasi:end cms
// rawasi:feature follow-ups

/** The staff role whose people answer what comes in, and go back to it. */
export const ANSWERERS = 'خدمة العملاء';
// rawasi:end follow-ups

/** The app's own staff: the roles they hold, and how many people hold each. */
const STAFF = [
  {
    name: 'مشرف التشغيل',
    description: 'كل الصلاحيات عدا أدوار الفريق',
    permissions: PERMISSION_KEYS.filter((key) => !key.startsWith('staff-roles:')),
    people: 3,
  },
  {
    name: 'الدعم الفني',
    description: 'يطّلع على كل شيء ولا يغيّر شيئًا',
    permissions: PERMISSION_KEYS.filter((key) => key.endsWith(':view')),
    people: 14,
  },
  // rawasi:feature cms
  {
    name: EDITORS,
    description: 'صفحات الموقع ومقالاته ورسائله',
    permissions: PERMISSION_KEYS.filter((key) => key.startsWith('cms-')),
    people: 4,
  },
  // rawasi:end cms
  // rawasi:feature follow-ups
  {
    name: ANSWERERS,
    description: 'يردون على ما يصل، ويعودون إليه في موعده',
    permissions: PERMISSION_KEYS.filter((key) => /^(follow-ups|cms-messages):/.test(key)),
    people: 5,
  },
  // rawasi:end follow-ups
];

/**
 * Gives each of `people` an account, unless they have one: the first can always sign in, one in ten
 * of the others has left. Answers with their accounts, in order: a person is known by their email,
 * or by their mobile once someone has changed it.
 */
export async function addAccounts(
  { prisma, now, passwordHash }: Demo,
  faker: ArabicFaker,
  people: readonly Person[],
  more: { roleId?: string } = {},
): Promise<{ id: string; email: string }[]> {
  await prisma.user.createMany({
    data: people.map(({ email, name, mobile }, i) => ({
      email,
      name,
      mobile,
      passwordHash,
      roleId: more.roleId ?? null,
      isActive: i === 0 || faker.boolean(0.9),
      createdAt: faker.instant(now, -180, -30),
      lastLoginAt: faker.maybe(() => faker.instant(now, -30, 0)),
    })),
    skipDuplicates: true,
  });
  const accounts = await prisma.user.findMany({
    where: {
      OR: [
        { email: { in: people.map((p) => p.email) } },
        { mobile: { in: people.map((p) => p.mobile) } },
      ],
    },
    select: { id: true, email: true, mobile: true },
  });
  return people.map(
    ({ email, mobile }) =>
      (accounts.find((a) => a.email === email) ?? accounts.find((a) => a.mobile === mobile))!,
  );
}

/** The app's staff, with their roles. */
export async function fillPeople(demo: Demo): Promise<SignIn[]> {
  const faker = new ArabicFaker('people');
  const signIn: SignIn[] = [];
  for (const { people: count, ...role } of STAFF) {
    const { id: roleId } =
      (await demo.prisma.role.findUnique({ where: { name: role.name } })) ??
      (await demo.prisma.role.create({ data: role }));
    const people = faker.times(count, () => faker.person());
    const [first] = await addAccounts(demo, faker, people, { roleId });
    signIn.push({ who: role.name, email: first!.email });
  }
  return signIn;
}
