import type { Db } from '../../../database/prisma.service';
import type { ConversionSubject } from './interfaces/conversions.repository.interface';

/** Reads who a record is about; null when it is gone. */
type SubjectReader = (db: Db, id: string) => Promise<ConversionSubject | null>;

/**
 * Who each kind of record is about, by its resource: read when a platform is told of it, so nobody's
 * name or number is kept twice. **A record of the project's own that it counts
 * (`marketing.happened`) gets its line here.** `details` go to the project's own webhook alone.
 */
export const SUBJECTS: Readonly<Record<string, SubjectReader>> = {
  'cms-messages': async (db, id) => {
    const message = await db.cmsMessage.findUnique({
      where: { id },
      select: {
        name: true,
        email: true,
        mobile: true,
        subject: true,
        body: true,
        page: { select: { title: true } },
      },
    });
    if (!message) return null;
    const { name, email, mobile, subject, body, page } = message;
    return {
      name,
      email,
      phone: mobile,
      details: { subject, message: body || null, page: page?.title ?? null },
    };
  },
};
