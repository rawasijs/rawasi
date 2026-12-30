import type { Prisma, SendingSetting, SendingTest } from '../../../generated/prisma';
import type { Check } from '../common/checks';
import type { ServiceName } from '../common/services';

export const SENDING_REPOSITORY = Symbol('SENDING_REPOSITORY');

export interface ISendingRepository {
  /** The provider in use for a service; null while the server's own settings stand. */
  active(service: string): Promise<SendingSetting | null>;
  /** Every provider ever set, in use or not. */
  all(): Promise<SendingSetting[]>;
  /** Saves a provider's settings and puts it in use, the one before it kept but not in use. */
  use(
    service: ServiceName,
    provider: string,
    data: { values: Prisma.InputJsonObject; secret: string | null },
  ): Promise<void>;
  /** Back to the server's own settings. */
  release(service: ServiceName): Promise<void>;
  /** How the last try of each service went. */
  tests(): Promise<SendingTest[]>;
  keepTest(service: ServiceName, provider: string, check: Check, testedAt: Date): Promise<void>;
  /** What was set or used since is not what was tried. */
  forgetTest(service: ServiceName): Promise<void>;
  /** Where a try's message goes: whoever tries it. */
  person(userId: string): Promise<{ email: string; mobile: string | null; locale: string } | null>;
}
