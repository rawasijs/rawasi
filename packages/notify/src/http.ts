import { cutText } from '@rawasi/shared';
import { NotifyError } from './types';

export const SEND_TIMEOUT_MS = 10_000;

export interface DriverHttp {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

export interface DriverResponse {
  status: number;
  ok: boolean;
  text: string;
  /** The body parsed, or null when it is not JSON. */
  json: unknown;
}

/** One call. No answer (network, timeout) is a retriable NotifyError; every HTTP answer is returned. */
export async function request(
  provider: string,
  url: string,
  init: { method?: 'GET' | 'POST'; headers: Record<string, string>; body?: string },
  http: DriverHttp = {},
): Promise<DriverResponse> {
  let res: Response;
  try {
    res = await (http.fetch ?? fetch)(url, {
      method: init.method ?? 'POST',
      headers: { accept: 'application/json', ...init.headers },
      body: init.body,
      signal: AbortSignal.timeout(http.timeoutMs ?? SEND_TIMEOUT_MS),
    });
  } catch (e) {
    const name = e instanceof Error ? e.name : '';
    throw new NotifyError(
      provider,
      name === 'TimeoutError' || name === 'AbortError' ? 'timeout' : 'unreachable',
      true,
    );
  }
  const text = await res.text().catch(() => '');
  let json: unknown;
  try {
    json = text ? (JSON.parse(text) as unknown) : null;
  } catch {
    json = null;
  }
  return { status: res.status, ok: res.ok, text, json };
}

/** POSTs and turns every failure into a NotifyError: 429 and 5xx retriable, 4xx not. */
export async function post(
  provider: string,
  url: string,
  init: { headers: Record<string, string>; body: string },
  http: DriverHttp = {},
): Promise<{ status: number; json: unknown }> {
  const res = await request(provider, url, { method: 'POST', ...init }, http);
  if (!res.ok) {
    throw new NotifyError(
      provider,
      `HTTP ${res.status}: ${cutText(res.text, 200)}`,
      res.status === 429 || res.status >= 500,
    );
  }
  return { status: res.status, json: res.json };
}

/** International digits without the plus, as most gateways want. */
export function digitsOnly(e164: string, provider: string): string {
  const d = e164.replace(/^\+/, '');
  if (!/^[1-9]\d{7,14}$/.test(d))
    throw new NotifyError(provider, 'not an international number', false);
  return d;
}
