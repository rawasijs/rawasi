import type { AiModel } from '@rawasi/ai';
import type { AiSettings } from '../../../generated/prisma';
import type { AiPricing } from '../ai-price';
import type {
  AiModelsDto,
  AiSettingsDto,
  ListAiModelsDto,
  UpdateAiSettingsDto,
} from '../dto/ai-settings.dto';

export const AI_SETTINGS_REPOSITORY = Symbol('AI_SETTINGS_REPOSITORY');
export const AI_SETTINGS_SERVICE = Symbol('AI_SETTINGS_SERVICE');

export type AiSettingsData = Omit<AiSettings, 'id' | 'updatedAt'>;

export interface IAiSettingsRepository {
  find(): Promise<AiSettings | null>;
  save(data: AiSettingsData): Promise<AiSettings>;
}

/** The model as it is set now: in the admin, else in the environment. */
export interface AiSetup {
  /** Null while none is set. */
  model: AiModel | null;
  name: string | null;
  pricing: AiPricing;
}

export interface IAiSettingsService {
  /** `timeoutMs`: how long the model may take over one answer, where the usual is too short. */
  setup(options?: { timeoutMs?: number }): Promise<AiSetup>;
  get(): Promise<AiSettingsDto>;
  update(dto: UpdateAiSettingsDto): Promise<AiSettingsDto>;
  /** What there is to choose from at a provider, asked of it with the key. */
  models(dto: ListAiModelsDto): Promise<AiModelsDto>;
}
