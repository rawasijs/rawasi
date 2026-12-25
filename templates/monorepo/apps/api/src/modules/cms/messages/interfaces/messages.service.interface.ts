import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  CmsMessageDto,
  CmsMessageFilterDto,
  CmsMessageReceivedDto,
  CreateCmsMessageDto,
  UpdateCmsMessageDto,
} from '../dto/message.dto';

export const CMS_MESSAGES_SERVICE = Symbol('CMS_MESSAGES_SERVICE');

export interface ICmsMessagesService {
  list(q: ListQuery<CmsMessageFilterDto>): Promise<Paginated<CmsMessageDto>>;
  get(id: string): Promise<CmsMessageDto>;
  update(id: string, dto: UpdateCmsMessageDto): Promise<CmsMessageDto>;
  remove(id: string): Promise<void>;
  /** A message from one of the site's forms: kept, and emailed to its address in the background. */
  receive(dto: CreateCmsMessageDto): Promise<CmsMessageReceivedDto>;
}
