import type { CmsMessage, Prisma } from '../../../../generated/prisma';
import type { Db } from '../../../../database/prisma.service';
// rawasi:feature marketing
import type { SourceDto } from '../../../marketing/conversions/dto/source.dto';
// rawasi:end marketing
// rawasi:feature follow-ups
import type { FollowUpStateRow } from '../../../follow-ups/state';
// rawasi:end follow-ups

export const CMS_MESSAGES_REPOSITORY = Symbol('CMS_MESSAGES_REPOSITORY');

/** A message with its page and its form by name, without what the database keeps beside it to search by. */
export type CmsMessageRow = Omit<CmsMessage, 'searchText' | 'soundText' | 'pageId' | 'formId'> & {
  page: { id: string; title: string } | null;
  form: { id: string; name: string } | null;
  // rawasi:feature marketing
  source: SourceDto | null;
  // rawasi:end marketing
  // rawasi:feature follow-ups
  followUp: FollowUpStateRow | null;
  // rawasi:end follow-ups
};

export type NewCmsMessage = Pick<
  CmsMessage,
  'name' | 'email' | 'mobile' | 'subject' | 'body' | 'locale' | 'pageId' | 'formId'
> & { answers: Prisma.InputJsonValue };

export interface ICmsMessagesRepository {
  findPage(
    q: {
      search?: string;
      status?: 'new' | 'read';
      /** Those sent from this page's own form. */
      pageId?: string;
      /** Those that answer this form. */
      formId?: string;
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
  /** Who is emailed a message: those its form names, else the site's own address, if it has one. */
  notifyEmails(id: string, db?: Db): Promise<string[]>;
}
