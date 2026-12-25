import { randomUUID } from 'node:crypto';
import { ArabicFaker } from '@rawasi/seed';
import { addCivilDays, businessToday } from '@rawasi/shared';
import type { Prisma } from '../../src/generated/prisma';
import { dayAt } from '../../src/modules/follow-ups/state';
import type { Demo } from './index';
import { ANSWERERS } from './people';

/** What is written of someone as they are gone back to. */
const NOTES = [
  'اتصلت ولم يُجب، أعاود الاتصال غدًا صباحًا.',
  'أرسلت له التفاصيل على واتساب، وينتظر عرض السعر.',
  'يفضّل التواصل بعد العصر.',
  'طلب صورًا لأعمال سابقة، وأرسلتها.',
  'يقارن بين عرضين، ويرد خلال أيام.',
  'حددنا موعد الزيارة، وأكّده.',
  'أجبت عن سؤاله، وشكرنا على سرعة الرد.',
];

/** Where the last messages read stand, one after the other; every one before them is done with. */
const RECENT = ['now', 'late', 'coming', 'done', 'unplanned', 'coming', 'late', 'now'] as const;
const CYCLES = 3;

/**
 * Who goes back to each of the site's messages, when, and what was said of it so far. What visitors
 * send is followed from the moment it comes: a message that is not is one of the made-up.
 */
export async function fillSiteFollowUps({ prisma, now, today, adminEmail }: Demo): Promise<void> {
  const messages = await prisma.cmsMessage.findMany({
    where: { followUp: null },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { id: true, createdAt: true, readAt: true },
  });
  const person = (where: Prisma.UserWhereInput) =>
    prisma.user.findMany({
      where: { ...where, isActive: true },
      orderBy: { email: 'asc' },
      select: { id: true },
    });
  const [admin] = await person({ email: adminEmail });
  const team = await person({ role: { name: ANSWERERS } });
  if (!admin || team.length === 0) return;

  const faker = new ArabicFaker('follow-ups');
  const followUps: Prisma.FollowUpCreateManyInput[] = [];
  const entries: Prisma.FollowUpEntryCreateManyInput[] = [];
  let read = 0;
  for (const { id: messageId, createdAt, readAt } of messages) {
    const id = randomUUID();
    const followUp = {
      ...{ id, entityType: 'cms-messages', entityId: messageId, messageId, createdAt },
    };
    // Nobody has opened it yet: it waits for whoever takes it.
    if (!readAt) {
      followUps.push(followUp);
      continue;
    }
    const n = read++;
    const state = n < RECENT.length * CYCLES ? RECENT[n % RECENT.length]! : 'done';
    // The administrator, who is signed in as first, has some of their own.
    const { id: assigneeId } = n % 3 === 0 ? admin : faker.pick(team);
    const since = Math.min(readAt.getTime(), now.getTime() - 3_600_000);
    const until = Math.min(faker.instant(new Date(since), 0.5, 3).getTime(), now.getTime());
    /** Part of the way from when it was read to the last that was done about it. */
    const at = (part: number) => new Date(since + (until - since) * part);
    const received = businessToday(createdAt);
    const ahead = { now: 0, late: -faker.int(1, 4), coming: faker.int(1, 6) };
    const due =
      state === 'unplanned'
        ? null
        : state === 'done'
          ? businessToday(new Date(until))
          : addCivilDays(today, ahead[state]);
    // Nobody goes back to a message before it comes.
    const day = due && dayAt(due < received ? received : due);
    const doneAt = state === 'done' ? new Date(until) : null;
    followUps.push({ ...followUp, assigneeId, dueOn: day, doneAt });

    const said = { followUpId: id, authorId: assigneeId };
    entries.push({
      ...said,
      ...{ kind: 'assigned', personId: assigneeId, createdAt: at(0) },
      authorId: faker.boolean(0.4) ? admin.id : assigneeId,
    });
    if (faker.boolean(0.6))
      entries.push({ ...said, kind: 'note', body: faker.pick(NOTES), createdAt: at(0.4) });
    if (day) entries.push({ ...said, kind: 'planned', day, createdAt: at(0.5) });
    if (doneAt) entries.push({ ...said, kind: 'done', createdAt: at(1) });
  }
  await prisma.followUp.createMany({ data: followUps });
  await prisma.followUpEntry.createMany({ data: entries });
}
