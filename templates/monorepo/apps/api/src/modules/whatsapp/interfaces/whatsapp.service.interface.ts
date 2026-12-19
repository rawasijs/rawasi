import type { PaginationQueryDto, SearchPaginationQueryDto, ListQuery } from '@rawasi/nest-common';
import type { SendWhatsAppMessageDto } from '@rawasi/nest-whatsapp';
import type { Paginated } from '@rawasi/shared';
import type {
  ConnectWhatsAppNumberDto,
  SentWhatsAppMessageDto,
  WhatsAppConversationDto,
  WhatsAppMessageDto,
  WhatsAppNumberDto,
} from '../dto/whatsapp.dto';

export const WHATSAPP_SERVICE = Symbol('WHATSAPP_SERVICE');

/** An organization's WhatsApp: its number, its conversations, and replying to its customers. */
export interface IWhatsAppService {
  number(organizationId: string): Promise<WhatsAppNumberDto>;
  connect(organizationId: string, dto: ConnectWhatsAppNumberDto): Promise<WhatsAppNumberDto>;
  disconnect(organizationId: string): Promise<void>;
  conversations(
    organizationId: string,
    q: ListQuery<SearchPaginationQueryDto>,
  ): Promise<Paginated<WhatsAppConversationDto>>;
  conversation(organizationId: string, contact: string): Promise<WhatsAppConversationDto>;
  thread(
    organizationId: string,
    contact: string,
    q: ListQuery<PaginationQueryDto>,
  ): Promise<Paginated<WhatsAppMessageDto>>;
  send(
    organizationId: string,
    contact: string,
    dto: SendWhatsAppMessageDto,
    userId: string,
  ): Promise<SentWhatsAppMessageDto>;
}
