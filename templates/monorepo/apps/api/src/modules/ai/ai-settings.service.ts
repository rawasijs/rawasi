import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { SecretBox } from '@rawasi/server';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { ENV, type Env } from '../../config/env';
import type { AiSettings } from '../../generated/prisma';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { providerFailure } from './ai-calls';
import { MODEL_FROM, type AiProvider, type ModelFrom } from './ai-model';
import { KNOWN_PRICES, pricingOf } from './ai-price';
import type {
  AiModelsDto,
  AiSettingsDto,
  ListAiModelsDto,
  UpdateAiSettingsDto,
} from './dto/ai-settings.dto';
import {
  AI_SETTINGS_REPOSITORY,
  type AiSetup,
  type IAiSettingsRepository,
  type IAiSettingsService,
} from './interfaces/ai-settings.interface';
import { listModels } from './model-list';

/** What the key is sealed for: it opens nowhere else. */
const SEALED_FOR = 'ai-settings';
const PRICES = Object.entries(KNOWN_PRICES).map(([model, { input, output }]) => ({
  model,
  input,
  output,
}));

/**
 * The model everything in the app speaks to, set in the admin: the provider, the model, its key
 * (sealed, never shown again) and its price. Until it is set there, the environment's (AI_*).
 */
@Injectable()
export class AiSettingsService implements IAiSettingsService {
  constructor(
    @Inject(AI_SETTINGS_REPOSITORY) private readonly settings: IAiSettingsRepository,
    @Inject(MODEL_FROM) private readonly modelFrom: ModelFrom,
    private readonly box: SecretBox,
    @Inject(ENV) private readonly env: Env,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async setup({ timeoutMs }: { timeoutMs?: number } = {}): Promise<AiSetup> {
    const row = await this.settings.find();
    const name = row?.model ?? this.env.AI_MODEL;
    const model = row
      ? this.modelFrom({
          provider: row.provider as AiProvider,
          model: row.model,
          baseUrl: row.baseUrl,
          apiKey: row.sealedKey && this.box.open(row.sealedKey, SEALED_FOR),
          timeoutMs,
        })
      : this.modelFrom({
          provider: this.env.AI_PROVIDER,
          model: this.env.AI_MODEL,
          baseUrl: this.env.AI_BASE_URL,
          apiKey: this.env.AI_API_KEY,
          timeoutMs,
          allowPrivate: true,
        });
    return {
      model,
      name: model && name,
      pricing: pricingOf(
        name,
        row ? { input: row.priceInput, output: row.priceOutput } : undefined,
      ),
    };
  }

  async get(): Promise<AiSettingsDto> {
    const row = await this.settings.find();
    if (row) return toDto(row);
    return {
      provider: this.env.AI_PROVIDER,
      model: this.env.AI_MODEL,
      baseUrl: this.env.AI_BASE_URL ?? null,
      keyHint: null,
      priceInput: 0,
      priceOutput: 0,
      prices: PRICES,
      fromServer: true,
    };
  }

  async update(dto: UpdateAiSettingsDto): Promise<AiSettingsDto> {
    const before = await this.settings.find();
    const on = dto.provider !== 'none';
    const kept = keptFor(before, dto);
    if (on && !dto.apiKey && !kept?.sealedKey) throw keyNeeded();
    const after = await this.settings.save({
      provider: dto.provider,
      model: on ? dto.model : (before?.model ?? this.env.AI_MODEL),
      baseUrl: on ? (dto.baseUrl ?? null) : null,
      sealedKey: !on ? null : dto.apiKey ? this.box.seal(dto.apiKey, SEALED_FOR) : kept!.sealedKey,
      keyHint: !on ? null : dto.apiKey ? dto.apiKey.slice(-4) : kept!.keyHint,
      priceInput: dto.priceInput ?? 0,
      priceOutput: dto.priceOutput ?? 0,
    });
    // rawasi:feature audit
    await this.audit.record({
      entityType: 'ai-settings',
      entityId: after.id,
      action: before ? 'updated' : 'created',
      before: before && shown(before),
      after: { ...shown(after), ...(dto.apiKey ? { newKey: true } : {}) },
    });
    // rawasi:end audit
    return toDto(after);
  }

  async models({ provider, baseUrl, apiKey }: ListAiModelsDto): Promise<AiModelsDto> {
    if (provider === 'none') return { models: [] };
    const kept = keptFor(await this.settings.find(), { provider, baseUrl });
    const key = apiKey ?? (kept?.sealedKey && this.box.open(kept.sealedKey, SEALED_FOR));
    if (!key) throw keyNeeded();
    try {
      return { models: await listModels({ provider, baseUrl, apiKey: key }) };
    } catch (e) {
      throw providerFailure(e);
    }
  }
}

/** A key kept is sent only where it was given for: another address asks for its own. */
const keptFor = (row: AiSettings | null, to: Pick<UpdateAiSettingsDto, 'provider' | 'baseUrl'>) =>
  row?.provider === to.provider && row.baseUrl === (to.baseUrl ?? null) ? row : null;

const keyNeeded = () =>
  AppError.of(
    HttpStatus.BAD_REQUEST,
    ERROR_CODES.VALIDATION_ERROR,
    'Give the key of this provider',
    { field: 'apiKey', meta: { rule: 'isNotEmpty' } },
  );
// rawasi:feature audit

/** What the activity log keeps: never the key, sealed or not. */
const shown = ({ provider, model, baseUrl, keyHint, priceInput, priceOutput }: AiSettings) => ({
  provider,
  model,
  baseUrl,
  endsWith: keyHint,
  priceInput,
  priceOutput,
});
// rawasi:end audit

const toDto = (row: AiSettings): AiSettingsDto => ({
  provider: row.provider as AiProvider,
  model: row.model,
  baseUrl: row.baseUrl,
  keyHint: row.keyHint,
  priceInput: row.priceInput,
  priceOutput: row.priceOutput,
  prices: PRICES,
  fromServer: false,
});
