import { AnthropicModel, OpenAiCompatibleModel, type AiModel } from '@rawasi/ai';

export const AI_PROVIDERS = ['none', 'anthropic', 'openai'] as const;
export type AiProvider = (typeof AI_PROVIDERS)[number];

/** What reaches a model: set in the admin, or in the environment (AI_*). */
export interface ModelSettings {
  provider: AiProvider;
  model: string;
  baseUrl?: string | null;
  apiKey?: string | null;
  /** How long it may take over one answer; two minutes unless said. */
  timeoutMs?: number;
  /** The server's own settings may name an address of its network (a local Ollama); the admin's never. */
  allowPrivate?: boolean;
}

/** Makes the model (`AiModel` from @rawasi/ai) of some settings. The e2e tests put their own here. */
export const MODEL_FROM = Symbol('MODEL_FROM');
export type ModelFrom = (settings: ModelSettings) => AiModel | null;

/** The model these settings reach, or null when they reach none. */
export const modelFrom: ModelFrom = (s) => {
  if (s.provider === 'none' || !s.apiKey) return null;
  const options = {
    apiKey: s.apiKey,
    model: s.model,
    allowPrivateBaseUrl: s.allowPrivate ?? false,
    ...(s.timeoutMs ? { timeoutMs: s.timeoutMs } : {}),
  };
  if (s.provider === 'anthropic')
    return new AnthropicModel({ ...options, ...(s.baseUrl ? { baseUrl: s.baseUrl } : {}) });
  return s.baseUrl ? new OpenAiCompatibleModel({ ...options, baseUrl: s.baseUrl }) : null;
};
