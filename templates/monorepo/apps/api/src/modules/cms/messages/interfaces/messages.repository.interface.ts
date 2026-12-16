import type { CmsMessage } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';

export const CMS_MESSAGES_REPOSITORY = Symbol('CMS_MESSAGES_REPOSITORY');

export interface ICmsMessagesRepository {
  findPage(
    q: { search?: string; status?: 'new' | 'read'; skip: number; take: number },
    db?: Db,
  ): Promise<{ rows: CmsMessage[]; total: number }>;
  findById(id: string, db?: Db): Promise<CmsMessage | null>;
  create(
    data: Pick<CmsMessage, 'name' | 'email' | 'mobile' | 'subject' | 'body' | 'locale'>,
    db?: Db,
  ): Promise<CmsMessage>;
  setReadAt(id: string, readAt: Date | null, db?: Db): Promise<CmsMessage>;
  delete(id: string, db?: Db): Promise<void>;
  /** Where the site's messages are emailed (its settings), if anywhere. */
  notifyEmail(db?: Db): Promise<string | null>;
}
