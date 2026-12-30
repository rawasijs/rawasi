import type { AiSettings } from '@starter/api-types';

/** Who makes the model, as people know them. */
export const PROVIDERS = ['claude', 'gpt', 'gemini', 'other', 'none'] as const;
export type Provider = (typeof PROVIDERS)[number];

const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';
const OPENAI = 'https://api.openai.com/v1';

/** How the API knows each, and where its key is made. */
export const REACHED: Record<
  Provider,
  { provider: AiSettings['provider']; baseUrl: string | null; keys?: string }
> = {
  claude: {
    provider: 'anthropic',
    baseUrl: null,
    keys: 'https://platform.claude.com/settings/keys',
  },
  gpt: { provider: 'openai', baseUrl: OPENAI, keys: 'https://platform.openai.com/api-keys' },
  gemini: { provider: 'openai', baseUrl: GEMINI, keys: 'https://aistudio.google.com/apikey' },
  other: { provider: 'openai', baseUrl: null },
  none: { provider: 'none', baseUrl: null },
};

/** Which of them these settings are. */
export function providerOf({ provider, baseUrl }: Pick<AiSettings, 'provider' | 'baseUrl'>) {
  if (provider === 'none') return 'none';
  if (provider === 'anthropic') return 'claude';
  if (baseUrl === OPENAI) return 'gpt';
  return baseUrl === GEMINI ? 'gemini' : 'other';
}
