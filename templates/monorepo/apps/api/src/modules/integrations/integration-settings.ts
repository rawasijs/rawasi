import { Inject, Injectable, Logger, type OnModuleInit } from '@nestjs/common';
import { SecretBox } from '@rawasi/server';
import { ENV, type Env } from '../../config/env';
import type { IntegrationSetting } from '../../generated/prisma';
import {
  envWith,
  SERVICE_NAMES,
  SERVICES,
  serverProvider,
  type ServiceName,
  type ServiceValues,
} from './common/services';
import {
  INTEGRATIONS_REPOSITORY,
  type IIntegrationsRepository,
} from './interfaces/integrations.repository.interface';

/** What its keys are sealed for: a value moved to another row does not open. */
const contextOf = (service: string, provider: string) => `service:${service}:${provider}`;

/**
 * Email, text messages and the payment gateway as they are set now: in the admin, else in the
 * server's `.env`. Read again at each use, so a change is felt at once on every instance.
 */
@Injectable()
export class IntegrationSettings implements OnModuleInit {
  private readonly logger = new Logger(IntegrationSettings.name);
  /** The provider last seen in use, for a log line written before the next look. */
  private readonly seen = new Map<ServiceName, string>();

  constructor(
    @Inject(INTEGRATIONS_REPOSITORY) private readonly repo: IIntegrationsRepository,
    private readonly box: SecretBox,
    @Inject(ENV) private readonly server: Env,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      for (const service of SERVICE_NAMES) await this.chosen(service);
    } catch (e) {
      // The database is not up yet: each use looks again.
      this.logger.warn(`Service settings not read: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  /** The settings as the admin set them; null while the server's own stand. */
  async chosen(service: ServiceName): Promise<Env | null> {
    const row = await this.repo.active(service);
    if (!row) {
      this.seen.delete(service);
      return null;
    }
    this.seen.set(service, row.provider);
    return envWith(this.server, service, row.provider, this.valuesOf(row));
  }

  /** The settings in use, wherever they are set. */
  async env(service: ServiceName): Promise<Env> {
    return (await this.chosen(service)) ?? this.server;
  }

  /** The settings kept and not in use now, the server's own among them: what was used before. */
  async others(service: ServiceName): Promise<Env[]> {
    const rows = (await this.repo.all()).filter(
      (r) => r.service === service && r.provider in SERVICES[service].providers,
    );
    const inAdmin = await this.repo.active(service);
    return [
      ...rows
        .filter((r) => r.activeOf === null)
        .map((r) => envWith(this.server, service, r.provider, this.valuesOf(r))),
      ...(inAdmin && this.onServer(service) ? [this.server] : []),
    ];
  }

  /** Whether messages really go out: `console` and `log` only pretend. */
  async sends(service: ServiceName): Promise<boolean> {
    return serverProvider(await this.env(service), service) !== null;
  }

  /** The provider's name as last seen; null while the server's own stands. */
  nameOf(service: ServiceName): string | null {
    return this.seen.get(service) ?? null;
  }

  /** What is kept for a provider, its keys opened. */
  valuesOf(
    row: Pick<IntegrationSetting, 'service' | 'provider' | 'values' | 'secret'>,
  ): ServiceValues {
    const secrets = row.secret
      ? (JSON.parse(this.box.open(row.secret, contextOf(row.service, row.provider))) as object)
      : {};
    return { ...(row.values as ServiceValues), ...secrets };
  }

  /** A provider's values as they are kept: its keys sealed, the rest as it is. */
  sealed(service: ServiceName, provider: string, values: ServiceValues) {
    const secrets = new Set(
      (SERVICES[service].providers[provider] ?? [])
        .filter((f) => f.kind === 'secret')
        .map((f) => f.key),
    );
    const part = (secret: boolean) =>
      Object.fromEntries(Object.entries(values).filter(([k]) => secrets.has(k) === secret));
    const keys = part(true);
    return {
      values: part(false),
      secret:
        Object.keys(keys).length > 0
          ? this.box.seal(JSON.stringify(keys), contextOf(service, provider))
          : null,
    };
  }

  /** The provider in the server's own `.env`. */
  onServer(service: ServiceName): string | null {
    return serverProvider(this.server, service);
  }
}
