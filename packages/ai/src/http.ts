import { assertSafeUrl, safeFetch, UrlNotAllowedError } from '@rawasi/server';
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
  const where = { allowPrivate, allowHttp: allowPrivate };
  await assertSafeUrl(url, where);
  let res: Response;
  try {
    const request = {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options.timeoutMs ?? 120_000),
    };
    res = await (options.fetch
      ? options.fetch(url, { ...request, redirect: 'manual' })
      : safeFetch(url, request, where));
  } catch (e) {
    if (e instanceof UrlNotAllowedError) throw e;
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
