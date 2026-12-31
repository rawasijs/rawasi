import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { PaymentProvider } from '@rawasi/payments';
import { SecretBox } from '@rawasi/server';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { check, type Check } from '../integrations/common/checks';
import { tryGateway } from '../integrations/common/gateway';
import {
  isProvider,
  isSplit,
  problemsOf,
  PROVIDER_NAMES,
  providerHints,
  PROVIDERS,
  providerWith,
  TEST_PROVIDER,
  triedWith,
  waysOf,
  type PayWay,
  type ProviderName,
  type ProviderValues,
} from './common/providers';
import type {
  PaymentGatewaySettingsDto,
  PaymentGatewayTestDto,
  SavePaymentGatewayDto,
} from './dto/payment-gateway.dto';
import {
  PAYMENT_LINKS_REPOSITORY,
  type GatewayRow,
  type IPaymentLinksRepository,
} from './interfaces/payment-links.repository.interface';
import { TestGateway } from './test-gateway';
import { webhookUrl } from './urls';

/** Builds a provider from its keys: a test puts a stand-in in its place. */
export const PROVIDER_FROM = Symbol('PROVIDER_FROM');
export type ProviderFrom = (name: ProviderName, values: ProviderValues) => PaymentProvider;

const contextOf = (scopeId: string, provider: string) => `payment-links:${scopeId}:${provider}`;

/**
 * The gateway each organization (or the app, without them) takes its links' money through, its keys
 * sealed. Built at each use, so a key changed is used at once; one used before is kept, for what it
 * took to be asked about and given back there.
 */
@Injectable()
export class PaymentGatewaysService {
  constructor(
    @Inject(PAYMENT_LINKS_REPOSITORY) private readonly repo: IPaymentLinksRepository,
    private readonly box: SecretBox,
    private readonly test: TestGateway,
    @Inject(PROVIDER_FROM) private readonly from: ProviderFrom,
    @Inject(ENV) private readonly env: Env,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  /** How its links may be paid now, the gateway's own ways first; none when nothing is set. */
  async ways(scopeId: string): Promise<PayWay[]> {
    return (await this.inUse(scopeId)).flatMap((r) =>
      waysOf(r.provider, this.valuesOf(scopeId, r)),
    );
  }

  /** The gateway one of those ways goes through, with what is written of it. */
  async forWay(
    scopeId: string,
    way: PayWay,
  ): Promise<{ gateway: PaymentProvider; values: Readonly<ProviderValues> } | null> {
    for (const row of await this.inUse(scopeId)) {
      const values = this.valuesOf(scopeId, row);
      if (waysOf(row.provider, values).includes(way))
        return { gateway: this.from(row.provider, values), values };
    }
    return null;
  }

  /** The one of a name, in use or used before. */
  async named(scopeId: string, provider: string): Promise<PaymentProvider | null> {
    const row = (await this.kept(scopeId)).find((r) => r.provider === provider);
    return row ? this.built(scopeId, row) : null;
  }

  /** Every one kept, the one in use first: any may have a word to say of a payment. */
  async all(scopeId: string): Promise<PaymentProvider[]> {
    const rows = await this.kept(scopeId);
    return [...rows.filter((r) => r.active), ...rows.filter((r) => !r.active)].map((r) =>
      this.built(scopeId, r),
    );
  }

  /** Those in use: the gateway, then those that split. */
  private async inUse(scopeId: string) {
    return (await this.kept(scopeId))
      .filter((r) => r.active)
      .sort((a, b) => PROVIDER_NAMES.indexOf(a.provider) - PROVIDER_NAMES.indexOf(b.provider))
      .sort((a, b) => Number(isSplit(a.provider)) - Number(isSplit(b.provider)));
  }

  async settings(scopeId: string): Promise<PaymentGatewaySettingsDto> {
    const rows = await this.kept(scopeId);
    return {
      provider: rows.find((r) => r.active && !isSplit(r.provider))?.provider ?? null,
      providers: PROVIDER_NAMES.filter((n) => n !== TEST_PROVIDER || this.test.offered).map(
        (name) => {
          const row = rows.find((r) => r.provider === name);
          const values = row ? this.valuesOf(scopeId, row) : {};
          return {
            ...{ name, splits: isSplit(name), on: row?.active ?? false },
            fields: PROVIDERS[name].map(({ key, kind, required, choices }) => ({
              ...{ key, kind, required, choices: [...(choices ?? [])] },
              value: values[key] ? (kind === 'secret' ? preview(values[key]) : values[key]) : null,
            })),
          };
        },
      ),
      webhookUrl: webhookUrl(this.env, scopeId),
    };
  }

  async save(scopeId: string, dto: SavePaymentGatewayDto): Promise<PaymentGatewaySettingsDto> {
    const values = await this.checked(scopeId, dto);
    // rawasi:feature audit
    const before = await this.namesInUse(scopeId);
    // rawasi:end audit
    const secrets = new Set(
      PROVIDERS[dto.provider].filter((f) => f.kind === 'secret').map((f) => f.key),
    );
    const part = (secret: boolean) =>
      Object.fromEntries(Object.entries(values).filter(([k]) => secrets.has(k) === secret));
    const keys = part(true);
    await this.repo.saveGateway(
      scopeId,
      {
        provider: dto.provider,
        values: part(false),
        secret: Object.keys(keys).length
          ? this.box.seal(JSON.stringify(keys), contextOf(scopeId, dto.provider))
          : null,
      },
      isSplit(dto.provider),
    );
    // rawasi:feature audit
    await this.record(scopeId, before);
    // rawasi:end audit
    return this.settings(scopeId);
  }

  /** One of them, or all: nothing is paid online then. */
  async turnOff(scopeId: string, provider?: ProviderName): Promise<PaymentGatewaySettingsDto> {
    // rawasi:feature audit
    const before = await this.namesInUse(scopeId);
    // rawasi:end audit
    await this.repo.turnOff(scopeId, provider);
    // rawasi:feature audit
    await this.record(scopeId, before);
    // rawasi:end audit
    return this.settings(scopeId);
  }

  /** Tries what is written, saved or not: the gateway is asked whether it takes the keys. */
  async tried(scopeId: string, dto: SavePaymentGatewayDto): Promise<PaymentGatewayTestDto> {
    const values = await this.checked(scopeId, dto);
    const { result, code, meta = {} } = await this.asked(dto.provider, values);
    return { result, code, meta };
  }

  private async asked(name: ProviderName, values: ProviderValues): Promise<Check> {
    if (name === TEST_PROVIDER) return check('warn', 'PRETEND');
    const gateway = this.from(name, values);
    let said: Check = check('ok', 'GATEWAY_OK');
    for (const reference of triedWith(name, values)) {
      said = await tryGateway(gateway, providerHints(name, values), reference);
      if (said.result === 'fail') break;
    }
    return said;
  }

  /** What was sent over what is kept: a secret left empty stays. */
  private async checked(scopeId: string, dto: SavePaymentGatewayDto): Promise<ProviderValues> {
    if (dto.provider === TEST_PROVIDER && !this.test.offered)
      throw invalid([{ field: 'provider', message: 'Not in production' }]);
    const row = (await this.kept(scopeId)).find((r) => r.provider === dto.provider);
    const kept = row ? this.valuesOf(scopeId, row) : {};
    const values: ProviderValues = {};
    for (const f of PROVIDERS[dto.provider]) {
      const given: unknown = dto.values?.[f.key];
      const typed = typeof given === 'string' ? given.trim() : undefined;
      const value =
        typed || (f.kind === 'secret' || typed === undefined ? kept[f.key] : '') || f.choices?.[0];
      if (value) values[f.key] = value;
    }
    const problems = problemsOf(dto.provider, values);
    if (problems.length) throw invalid(problems);
    return values;
  }

  private async kept(scopeId: string): Promise<(GatewayRow & { provider: ProviderName })[]> {
    return (await this.repo.gateways(scopeId)).filter(
      (r): r is GatewayRow & { provider: ProviderName } => isProvider(r.provider),
    );
  }

  private built(scopeId: string, row: GatewayRow & { provider: ProviderName }): PaymentProvider {
    return this.from(row.provider, this.valuesOf(scopeId, row));
  }

  private valuesOf(scopeId: string, row: GatewayRow): ProviderValues {
    const secrets = row.secret
      ? (JSON.parse(this.box.open(row.secret, contextOf(scopeId, row.provider))) as ProviderValues)
      : {};
    return { ...row.values, ...secrets };
  }
  // rawasi:feature audit

  private async namesInUse(scopeId: string): Promise<string | null> {
    return (await this.inUse(scopeId)).map((r) => r.provider).join(', ') || null;
  }

  private async record(scopeId: string, before: string | null) {
    const after = await this.namesInUse(scopeId);
    return this.audit.record({
      ...{ entityType: 'payment-link-settings', entityId: scopeId, action: 'updated' },
      ...{ before: { provider: before }, after: { provider: after } },
      ...(scopeId === 'default' ? {} : { scopeId }),
    });
  }
  // rawasi:end audit
}

const invalid = (problems: { field: string; message: string }[]) =>
  new AppError(
    HttpStatus.BAD_REQUEST,
    problems.map((p) => ({ code: ERROR_CODES.VALIDATION_ERROR, ...p })),
  );
const preview = (secret: string) => `…${secret.slice(-4)}`;

export const providerFrom =
  (test: TestGateway): ProviderFrom =>
  (name, values) =>
    providerWith(name, values, test);
