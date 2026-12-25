// rawasi:feature cms
import { mobileSearchDigits, truncateText } from '@rawasi/shared';
import { nameSearch } from '../../database/name-search';
// rawasi:end cms
import type { Db } from '../../database/prisma.service';

/** Who a record is about, and how to answer them. */
export interface FollowUpSubject {
  name: string;
  /** What it is about, in a few words. */
  about: string | null;
  phone: string | null;
  email: string | null;
}

/** How the follow-ups read one kind of record. */
export interface FollowedKind {
  /** Those of them that are still there. */
  read: (db: Db, ids: string[]) => Promise<({ id: string } & FollowUpSubject)[]>;
  /** What a search finds, the newest first, `take` of them at most. */
  find: (db: Db, search: string, take: number) => Promise<{ id: string }[]>;
  /** Its page in the web app. */
  page: (id: string) => string;
}

/**
 * The records the team follows up, by their resource. Who one is about is read here when it is
 * shown, so nobody's name or number is kept twice. **A record of the project's own that is followed
 * (`followUps.opened`) gets its entry here.**
 */
export const SUBJECTS: Readonly<Record<string, FollowedKind>> = {
  // rawasi:feature cms
  'cms-messages': {
    read: async (db, ids) => {
      const messages = await db.cmsMessage.findMany({
        where: { id: { in: ids } },
        select: {
          ...{ id: true, name: true, email: true, mobile: true, subject: true, body: true },
          page: { select: { title: true } },
        },
      });
      return messages.map(({ mobile, subject, body, page, ...m }) => ({
        ...m,
        phone: mobile,
        about:
          subject ?? (truncateText(body.replace(/\s+/g, ' ').trim(), 140) || (page?.title ?? null)),
      }));
    },
    find: (db, search, take) => {
      const digits = mobileSearchDigits(search);
      return db.cmsMessage.findMany({
        where: {
          OR: [...nameSearch(search), ...(digits ? [{ mobile: { contains: digits } }] : [])],
        },
        select: { id: true },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take,
      });
    },
    page: (id) => `/cms/messages/${id}`,
  },
  // rawasi:end cms
};
