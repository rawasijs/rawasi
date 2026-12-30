import type { Actor } from '../../../common/authority';
import type { ServiceName } from '../common/services';
import type {
  SaveIntegrationDto,
  IntegrationServiceDto,
  IntegrationTestDto,
  TestIntegrationDto,
} from '../dto/integrations.dto';

export const INTEGRATIONS_SERVICE = Symbol('INTEGRATIONS_SERVICE');

export interface IIntegrationsService {
  /** Email and SMS: who sends them, what each provider asks for, how the last try went. */
  list(): Promise<IntegrationServiceDto[]>;
  /**
   * Sends a message to whoever tries. What is in use is tried with an empty body, and how it went is
   * kept; what is typed and not saved is only answered.
   */
  test(service: ServiceName, dto: TestIntegrationDto, me: Actor): Promise<IntegrationTestDto>;
  /** Puts a provider in use, in place of the one before it or the server's own. */
  save(service: ServiceName, dto: SaveIntegrationDto): Promise<IntegrationServiceDto>;
  /** Back to the server's own settings; what was typed here is kept, not used. */
  release(service: ServiceName): Promise<IntegrationServiceDto>;
}
