import { AnthropicModel, OpenAiCompatibleModel, type AiModel } from '@rawasi/ai';
import type { Env } from '../../config/env';

/** The assistant's model (`AiModel` from @rawasi/ai), or null while AI_PROVIDER is `none`. */
export const AI_MODEL = Symbol('AI_MODEL');

export function aiModel(env: Env): AiModel | null {
  if (env.AI_PROVIDER === 'none' || !env.AI_API_KEY) return null;
  const options = { apiKey: env.AI_API_KEY, model: env.AI_MODEL };
  return env.AI_PROVIDER === 'anthropic'
    ? new AnthropicModel({ ...options, ...(env.AI_BASE_URL ? { baseUrl: env.AI_BASE_URL } : {}) })
    : new OpenAiCompatibleModel({ ...options, baseUrl: env.AI_BASE_URL! });
}
