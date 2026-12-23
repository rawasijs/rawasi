import type { CmsMessage } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_MESSAGES_REPOSITORY = Symbol('CMS_MESSAGES_REPOSITORY');

/** A message, without what the database keeps beside it to search by. */
export type CmsMessageRow = Omit<CmsMessage, 'searchText' | 'soundText'>;

export interface ICmsMessagesRepository {
  findPage(
    q: { search?: string; status?: 'new' | 'read'; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: CmsMessageRow[]; total: number }>;
  findById(id: string, db?: Db): Promise<CmsMessageRow | null>;
  create(
    data: Pick<CmsMessage, 'name' | 'email' | 'mobile' | 'subject' | 'body' | 'locale'>,
    db?: Db,
  ): Promise<CmsMessageRow>;
  setReadAt(id: string, readAt: Date | null, db?: Db): Promise<CmsMessageRow>;
  delete(id: string, db?: Db): Promise<void>;
  /** Where the site's messages are emailed (its settings), if anywhere. */
  notifyEmail(db?: Db): Promise<string | null>;
}
