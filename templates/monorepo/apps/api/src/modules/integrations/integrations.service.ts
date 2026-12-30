import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { UrlNotAllowedError } from '@rawasi/server';
import type { Actor } from '../../common/authority';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import type { IntegrationSetting, IntegrationTest } from '../../generated/prisma';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import type { CheckCode, TestResult } from './common/checks';
import {
  envWith,
  mayBeOff,
  OFF,
  problemsOf,
  SERVICE_NAMES,
  SERVICES,
  type ServiceName,
  type ServiceValues,
} from './common/services';
import type {
  SaveIntegrationDto,
  IntegrationServiceDto,
  IntegrationTestDto,
  TestIntegrationDto,
} from './dto/integrations.dto';
import {
  INTEGRATIONS_REPOSITORY,
  type IIntegrationsRepository,
} from './interfaces/integrations.repository.interface';
import type { IIntegrationsService } from './interfaces/integrations.service.interface';
import { MAIL_HOST_CHECK, type MailHostCheck } from './mail-host';
import { IntegrationSettings } from './integration-settings';
import { IntegrationTester } from './integrations.tester';

/** Email, SMS and payments set from the admin, and tried before anyone counts on them. */
@Injectable()
export class IntegrationsService implements IIntegrationsService {
  constructor(
    @Inject(INTEGRATIONS_REPOSITORY) private readonly repo: IIntegrationsRepository,
    private readonly settings: IntegrationSettings,
    private readonly tester: IntegrationTester,
    @Inject(MAIL_HOST_CHECK) private readonly mailHost: MailHostCheck,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async list(): Promise<IntegrationServiceDto[]> {
    const [rows, tests] = await Promise.all([this.repo.all(), this.repo.tests()]);
    return SERVICE_NAMES.map((s) => this.shown(s, rows, tests));
  }

  async test(
    service: ServiceName,
    dto: TestIntegrationDto,
    me: Actor,
  ): Promise<IntegrationTestDto> {
    const person = await this.repo.person(me.userId);
    if (!person) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'No such person');
    const to = { ...person, locale: person.locale === 'en' ? ('en' as const) : ('ar' as const) };
    let env = await this.settings.env(service);
    if (dto.provider !== undefined) {
      const { values } = await this.typed(service, dto.provider, dto.values);
      env = envWith(this.env, service, dto.provider, values);
    }
    const found = await this.tester.test(service, env, to);
    const testedAt = this.now();
    if (dto.provider === undefined)
      await this.repo.keepTest(service, env[SERVICES[service].driver], found, testedAt);
    return { code: found.code, result: found.result, meta: found.meta ?? {}, testedAt };
  }

  async save(service: ServiceName, dto: SaveIntegrationDto): Promise<IntegrationServiceDto> {
    const {
      values,
      // rawasi:feature audit
      changed,
      // rawasi:end audit
    } = await this.typed(service, dto.provider, dto.values);
    await this.repo.use(service, dto.provider, this.settings.sealed(service, dto.provider, values));
    await this.repo.forgetTest(service);
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'integrations',
      entityId: service,
      action: 'updated',
      description: dto.provider,
      after: { provider: dto.provider, ...this.shownValues(service, dto.provider, values) },
      ...(changed.length > 0 ? { before: { keysChanged: changed } } : {}),
    });
    // rawasi:end audit
    return this.one(service);
  }

  async release(service: ServiceName): Promise<IntegrationServiceDto> {
    const before = await this.repo.active(service);
    if (before) {
      await this.repo.release(service);
      await this.repo.forgetTest(service);
      // rawasi:feature audit
      await this.audit.record({
        entityType: 'integrations',
        entityId: service,
        action: 'updated',
        before: { provider: before.provider },
        after: { provider: null },
      });
      // rawasi:end audit
    }
    return this.one(service);
  }

  private async one(service: ServiceName): Promise<IntegrationServiceDto> {
    return this.shown(service, await this.repo.all(), await this.repo.tests());
  }

  /** What was typed for a provider, over what is kept of it: a secret left out stays. */
  private async typed(service: ServiceName, provider: string, typed: Record<string, unknown> = {}) {
    const fields = SERVICES[service].providers[provider];
    if (!fields && !(provider === OFF && mayBeOff(service)))
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'Not one of this service’s providers',
        { field: 'provider' },
      );
    const row = (await this.repo.all()).find(
      (r) => r.service === service && r.provider === provider,
    );
    const before = row ? this.settings.valuesOf(row) : {};
    const values: ServiceValues = {};
    const changed: string[] = [];
    for (const f of fields ?? []) {
      const sent = typed[f.key];
      const text =
        typeof sent === 'string' ? sent.trim() : typeof sent === 'boolean' ? `${sent}` : '';
      const value = text || (f.kind === 'secret' ? (before[f.key] ?? '') : '');
      if (value) values[f.key] = value;
      if (f.kind === 'secret' && text) changed.push(f.key);
    }
    const problems = problemsOf(service, provider, values);
    // The password kept was given for one server: another one is asked for its own.
    if (
      provider === 'smtp' &&
      before.password &&
      !changed.includes('password') &&
      before.host !== values.host
    )
      problems.push({ field: 'password', message: 'Another server needs its own password' });
    if (problems.length > 0)
      throw new AppError(
        HttpStatus.BAD_REQUEST,
        problems.map((p) => ({ code: ERROR_CODES.VALIDATION_ERROR, ...p })),
      );
    if (provider === 'smtp') await this.assertPublic(values.host!);
    return { values, changed };
  }

  /** A name that leads inside the network is refused, whatever it looks like. */
  private async assertPublic(host: string) {
    try {
      await this.mailHost(host);
    } catch (e) {
      if (!(e instanceof UrlNotAllowedError)) throw e;
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'No public mail server has this name',
        { field: 'host' },
      );
    }
  }

  private shown(
    service: ServiceName,
    rows: readonly IntegrationSetting[],
    tests: readonly IntegrationTest[],
  ): IntegrationServiceDto {
    const active = rows.find((r) => r.service === service && r.activeOf !== null);
    const onServer = this.settings.onServer(service);
    const test = tests.find((x) => x.service === service);
    const inUse = active?.provider ?? this.env[SERVICES[service].driver];
    return {
      service,
      source: active ? 'admin' : onServer ? 'server' : 'none',
      provider: active?.provider ?? onServer,
      serverProvider: onServer,
      mayBeOff: mayBeOff(service),
      webhookUrl: null,
      // rawasi:feature billing
      // What a gateway's dashboard asks for, so a payment counts though its payer never came back.
      ...(service === 'payments' && this.env.API_URL
        ? { webhookUrl: `${this.env.API_URL}/api/v1/subscriptions/webhook` }
        : {}),
      // rawasi:end billing
      providers: Object.entries(SERVICES[service].providers).map(([name, fields]) => {
        const row = rows.find((r) => r.service === service && r.provider === name);
        const shown = this.shownValues(service, name, row ? this.settings.valuesOf(row) : {});
        return {
          name,
          fields: fields.map(({ key, kind, required }) => ({
            key,
            kind,
            required,
            value: shown[key] ?? null,
          })),
        };
      }),
      // The server's own settings may have changed since it was tried.
      lastTest:
        test && test.provider === inUse
          ? {
              code: test.code as CheckCode,
              result: test.result as TestResult,
              meta: test.meta as Record<string, string>,
              testedAt: test.testedAt,
            }
          : null,
    };
  }

  /** The values with each secret only as it looks. */
  private shownValues(service: ServiceName, provider: string, values: ServiceValues) {
    return Object.fromEntries<string>(
      (SERVICES[service].providers[provider] ?? [])
        .filter((f) => values[f.key])
        .map((f) => [f.key, f.kind === 'secret' ? looksOf(values[f.key]!) : values[f.key]!]),
    );
  }
}

/** The end of a long key, enough to tell it from another. */
const looksOf = (key: string) => (key.length >= 16 ? `…${key.slice(-4)}` : '…');
