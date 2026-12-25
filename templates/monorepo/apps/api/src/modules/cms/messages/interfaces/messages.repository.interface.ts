import type { CmsMessage } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
// rawasi:feature marketing
import type { SourceDto } from '../../../marketing/conversions/dto/source.dto';
// rawasi:end marketing
// rawasi:feature follow-ups
import type { FollowUpStateRow } from '../../../follow-ups/state';
// rawasi:end follow-ups

export const CMS_MESSAGES_REPOSITORY = Symbol('CMS_MESSAGES_REPOSITORY');

/** A message with its page by name, without what the database keeps beside it to search by. */
export type CmsMessageRow = Omit<CmsMessage, 'searchText' | 'soundText' | 'pageId'> & {
  page: { id: string; title: string } | null;
  // rawasi:feature marketing
  source: SourceDto | null;
  // rawasi:end marketing
  // rawasi:feature follow-ups
  followUp: FollowUpStateRow | null;
  // rawasi:end follow-ups
};

export type NewCmsMessage = Pick<
  CmsMessage,
  'name' | 'email' | 'mobile' | 'subject' | 'body' | 'locale' | 'pageId'
>;

export interface ICmsMessagesRepository {
  findPage(
    q: {
      search?: string;
      status?: 'new' | 'read';
      /** Those sent from this page's own form. */
      pageId?: string;
      // rawasi:feature marketing
      /** Those who came by this channel. */
      channel?: string;
      // rawasi:end marketing
      skip: number;
      take: number;
    },
    db?: Db,
  ): Promise<{ rows: CmsMessageRow[]; total: number }>;
  findById(id: string, db?: Db): Promise<CmsMessageRow | null>;
  hasPage(pageId: string, db?: Db): Promise<boolean>;
  create(data: NewCmsMessage, db?: Db): Promise<CmsMessageRow>;
  setReadAt(id: string, readAt: Date | null, db?: Db): Promise<CmsMessageRow>;
  delete(id: string, db?: Db): Promise<void>;
  /** Where the site's messages are emailed (its settings), if anywhere. */
  notifyEmail(db?: Db): Promise<string | null>;
}
