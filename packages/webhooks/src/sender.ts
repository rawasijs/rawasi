import { assertSafeUrl, safeFetch, UrlNotAllowedError, type SafeUrlOptions } from '@rawasi/server';
import { DELIVERY_TIMEOUT_MS } from './schedule';

export interface SendInput {
  url: string;
  body: string;
  headers: Record<string, string>;
}

export interface SendResult {
  ok: boolean;
  /** HTTP status, or null when no answer came (refused address, timeout, network). */
  status: number | null;
  durationMs: number;
  /** Why it failed, short and safe to show the endpoint's owner. Never the receiver's body. */
  error?: string;
}

export interface SenderOptions extends SafeUrlOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  now?: () => number;
}

/**
 * POSTs one delivery. The address is checked again as the connection is opened (DNS can change
 * since it was saved), redirects are not followed, and the receiver has `timeoutMs` to answer.
 * Only a 2xx counts as delivered.
 */
export async function sendWebhook(
  input: SendInput,
  options: SenderOptions = {},
): Promise<SendResult> {
  const now = options.now ?? (() => Date.now());
  const started = now();
  try {
    await assertSafeUrl(input.url, options);
  } catch (e) {
    const reason = e instanceof UrlNotAllowedError ? e.reason : 'invalid';
    return { ok: false, status: null, durationMs: 0, error: `url_not_allowed:${reason}` };
  }
  try {
    const request = {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'user-agent': 'webhooks/1', ...input.headers },
      body: input.body,
      signal: AbortSignal.timeout(options.timeoutMs ?? DELIVERY_TIMEOUT_MS),
    };
    const res = await (options.fetch
      ? options.fetch(input.url, { ...request, redirect: 'manual' })
      : safeFetch(input.url, request, options));
    await res.body?.cancel().catch(() => undefined);
    const ok = res.status >= 200 && res.status < 300;
    return {
      ok,
      status: res.status,
      durationMs: now() - started,
      ...(ok
        ? {}
        : { error: res.status >= 300 && res.status < 400 ? 'redirect' : `http_${res.status}` }),
    };
  } catch (e) {
    if (e instanceof UrlNotAllowedError)
      return { ok: false, status: null, durationMs: 0, error: `url_not_allowed:${e.reason}` };
    const timeout = e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError');
    return {
      ok: false,
      status: null,
      durationMs: now() - started,
      error: timeout ? 'timeout' : 'network',
    };
  }
}
