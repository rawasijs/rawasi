import { assertSafeUrl } from '@rawasi/server';
import { AiProviderError } from './types';

export interface ProviderHttpOptions {
  apiKey: string;
  model: string;
  baseUrl: string;
  /** Allow a private or http address (a local Ollama). Default false: the address must be public https. */
  allowPrivateBaseUrl?: boolean;
  timeoutMs?: number;
  fetch?: typeof fetch;
}

export async function postJson(
  options: ProviderHttpOptions,
  path: string,
  headers: Record<string, string>,
  body: unknown,
): Promise<unknown> {
  const url = `${options.baseUrl.replace(/\/$/, '')}${path}`;
  const allowPrivate = options.allowPrivateBaseUrl ?? false;
  await assertSafeUrl(url, { allowPrivate, allowHttp: allowPrivate });
  let res: Response;
  try {
    res = await (options.fetch ?? fetch)(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      redirect: 'manual',
      signal: AbortSignal.timeout(options.timeoutMs ?? 120_000),
    });
  } catch (e) {
    throw new AiProviderError(null, e instanceof Error ? e.message : 'network error');
  }
  const text = await res.text();
  if (!res.ok) throw new AiProviderError(res.status, text.slice(0, 500));
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AiProviderError(res.status, 'not JSON');
  }
}
