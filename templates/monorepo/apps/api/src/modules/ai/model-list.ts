import { AiProviderError } from '@rawasi/ai';
import { safeFetch } from '@rawasi/server';
import type { AiProvider } from './ai-model';

const TIMEOUT_MS = 20_000;
const CLAUDE = 'https://api.anthropic.com';
/** What a provider lists beside the models that write: speech, pictures, search, checks. */
const NOT_WRITERS =
  /embed|tts|audio|speech|voice|whisper|transcribe|realtime|live|image|imagen|veo|sora|dall-e|moderation|babbage|davinci|instruct|aqa|robotics|computer-use/i;

export interface ListOptions {
  provider: Exclude<AiProvider, 'none'>;
  baseUrl?: string | null;
  apiKey: string;
}

/** Asks an address a person gave: public ones only, no redirect followed. A test answers itself. */
export type ModelsGet = (
  url: string,
  init: { headers: Record<string, string>; signal: AbortSignal },
) => Promise<Response>;

/** The models this key opens, as the provider names them, the newest first where it says. */
export async function listModels(
  { provider, baseUrl, apiKey }: ListOptions,
  get: ModelsGet = safeFetch,
): Promise<string[]> {
  const claude = provider === 'anthropic';
  const base = (baseUrl ?? CLAUDE).replace(/\/+$/, '');
  const url = claude ? `${base}/v1/models?limit=100` : `${base}/models`;
  const body = await ask(url, get, {
    ...(claude
      ? { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' }
      : { authorization: `Bearer ${apiKey}` }),
  });
  const rows = Array.isArray(body?.data)
    ? (body.data as { id?: unknown; created?: unknown }[])
    : [];
  const age = (r: { created?: unknown }) => (typeof r.created === 'number' ? r.created : 0);
  return [
    ...new Set(
      rows
        .sort((a, b) => age(b) - age(a))
        .map((r) => (typeof r.id === 'string' ? r.id.replace(/^models\//, '') : ''))
        .filter((id) => id !== '' && !NOT_WRITERS.test(id)),
    ),
  ];
}

async function ask(
  url: string,
  get: ModelsGet,
  headers: Record<string, string>,
): Promise<{ data?: unknown } | null> {
  let answer: Response;
  try {
    answer = await get(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch {
    throw new AiProviderError(null, 'could not be reached');
  }
  if (!answer.ok) throw new AiProviderError(answer.status, 'refused the list of models');
  return (await answer.json().catch(() => null)) as { data?: unknown } | null;
}
