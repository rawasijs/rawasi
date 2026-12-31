import type { ListQuery, SearchPaginationQueryDto } from '@rawasi/nest-common';
import type { Locale, Paginated } from '@rawasi/shared';
import type {
  CreateWebhookDto,
  UpdateWebhookDto,
  WebhookDeliveriesQueryDto,
  WebhookDeliveryDto,
  WebhookDto,
  WebhookKindDto,
  WebhookTestDto,
  WebhookWithSecretDto,
} from '../dto/webhook.dto';

export const WEBHOOKS_SERVICE = Symbol('WEBHOOKS_SERVICE');

/** Who asks: a system is told of nothing its person may not see. */
export interface WebhookCaller {
  scopeId: string;
  userId: string;
  can: (key: string) => boolean;
}

export interface IWebhooksService {
  kinds(me: WebhookCaller, locale: Locale): WebhookKindDto[];
  list(scopeId: string, q: ListQuery<SearchPaginationQueryDto>): Promise<Paginated<WebhookDto>>;
  get(scopeId: string, id: string): Promise<WebhookDto>;
  create(me: WebhookCaller, dto: CreateWebhookDto): Promise<WebhookWithSecretDto>;
  update(me: WebhookCaller, id: string, dto: UpdateWebhookDto): Promise<WebhookDto>;
  /** Another secret in its place, at once: what is signed with the old one is no more. */
  newSecret(scopeId: string, id: string): Promise<WebhookWithSecretDto>;
  remove(scopeId: string, id: string): Promise<void>;
  /** Sends `ping` now and says how it was answered; nothing is kept of it. */
  test(scopeId: string, id: string): Promise<WebhookTestDto>;
  deliveries(
    scopeId: string,
    id: string,
    q: ListQuery<WebhookDeliveriesQueryDto>,
  ): Promise<Paginated<WebhookDeliveryDto>>;
  again(scopeId: string, id: string, deliveryId: string): Promise<void>;
}
