import type { Actor } from '../../../common/authority';
import type { ServiceName } from '../common/services';
import type {
  SaveSendingDto,
  SendingServiceDto,
  SendingTestDto,
  TestSendingDto,
} from '../dto/sending.dto';

export const SENDING_SERVICE = Symbol('SENDING_SERVICE');

export interface ISendingService {
  /** Email and SMS: who sends them, what each provider asks for, how the last try went. */
  list(): Promise<SendingServiceDto[]>;
  /**
   * Sends a message to whoever tries. What is in use is tried with an empty body, and how it went is
   * kept; what is typed and not saved is only answered.
   */
  test(service: ServiceName, dto: TestSendingDto, me: Actor): Promise<SendingTestDto>;
  /** Puts a provider in use, in place of the one before it or the server's own. */
  save(service: ServiceName, dto: SaveSendingDto): Promise<SendingServiceDto>;
  /** Back to the server's own settings; what was typed here is kept, not used. */
  release(service: ServiceName): Promise<SendingServiceDto>;
}
