import type { ConversionProviderName } from '@rawasi/marketing/server';
import type { ListQuery } from '@rawasi/nest-common';
import type { Paginated } from '@rawasi/shared';
import type {
  MarketingConnectionDto,
  MarketingConnectionTestDto,
  MarketingDeliveryDto,
  MarketingDeliveryFilterDto,
  MarketingRetriedDto,
  UpdateMarketingConnectionDto,
} from '../dto/connection.dto';

export const CONNECTIONS_SERVICE = Symbol('CONNECTIONS_SERVICE');
/** How the platforms are reached: a stand-in in the tests, which answer for them. */
export const CONVERSION_HTTP = Symbol('CONVERSION_HTTP');

export interface IConnectionsService {
  list(): Promise<MarketingConnectionDto[]>;
  update(
    provider: ConversionProviderName,
    dto: UpdateMarketingConnectionDto,
  ): Promise<MarketingConnectionDto>;
  /** Tells it of something made up, as a try its own tools show and nobody counts. */
  test(provider: ConversionProviderName): Promise<MarketingConnectionTestDto>;
  /** Tells it again of what it refused in the last week. */
  retry(provider: ConversionProviderName): Promise<MarketingRetriedDto>;
  deliveries(q: ListQuery<MarketingDeliveryFilterDto>): Promise<Paginated<MarketingDeliveryDto>>;
  /** A delivery for each platform connected that may be told of it (the `conversion-happened` job). */
  spread(conversionId: string): Promise<void>;
  /** One delivery (the `send-conversion` job); throws to be tried again, unless it is `lastTry`. */
  send(deliveryId: string, lastTry: boolean): Promise<void>;
}
