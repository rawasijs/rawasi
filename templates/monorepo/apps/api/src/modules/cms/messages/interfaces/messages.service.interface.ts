import type { ListQuery } from '@rawasi/nest-common';
// rawasi:feature marketing
import type { Visitor } from '@rawasi/server';
// rawasi:end marketing
import type { Locale, Paginated } from '@rawasi/shared';
// rawasi:feature marketing
import type { SentSource } from '@rawasi/marketing';
// rawasi:end marketing
import type { Answer } from '../../forms/answers';
import type {
  CmsMessageDto,
  CmsMessageFilterDto,
  CmsMessageReceivedDto,
  CreateCmsMessageDto,
  UpdateCmsMessageDto,
} from '../dto/message.dto';

export const CMS_MESSAGES_SERVICE = Symbol('CMS_MESSAGES_SERVICE');

/** What a visitor sent, checked and as it is kept. */
export interface KeptMessage {
  name: string;
  email?: string | null;
  mobile?: string | null;
  subject?: string | null;
  body?: string;
  locale?: Locale;
  pageId?: string;
  /** The form it answers, and each answer. */
  formId?: string;
  answers?: Answer[];
}
// rawasi:feature marketing

/** What brought a visitor, and whose message it is when the site's server says. */
export interface MessageVisitor {
  source?: SentSource;
  visitor?: Visitor | null;
}
// rawasi:end marketing

export interface ICmsMessagesService {
  list(q: ListQuery<CmsMessageFilterDto>): Promise<Paginated<CmsMessageDto>>;
  get(id: string): Promise<CmsMessageDto>;
  update(id: string, dto: UpdateCmsMessageDto): Promise<CmsMessageDto>;
  remove(id: string): Promise<void>;
  /** Keeps a message, and does what follows one: its emails, its lead, its follow-up. */
  keep(
    message: KeptMessage,
    // rawasi:feature marketing
    from?: MessageVisitor,
    // rawasi:end marketing
  ): Promise<CmsMessageReceivedDto>;
  /** A message from one of the site's own forms: kept, and emailed to its address in the background. */
  receive(
    dto: CreateCmsMessageDto,
    // rawasi:feature marketing
    /** Whose it is, when the site's server says: the ad platforms match by it. */
    visitor?: Visitor | null,
    // rawasi:end marketing
  ): Promise<CmsMessageReceivedDto>;
}
