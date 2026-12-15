import { NotifyError } from './types';

export const SEND_TIMEOUT_MS = 10_000;

export interface DriverHttp {
  fetch?: typeof fetch;
  timeoutMs?: number;
}

/** POSTs and turns every failure into a NotifyError: 429 and 5xx retriable, 4xx not. */
export async function post(
  provider: string,
  url: string,
  init: { headers: Record<string, string>; body: string },
  http: DriverHttp = {},
): Promise<{ status: number; json: unknown }> {
  let res: Response;
  try {
    res = await (http.fetch ?? fetch)(url, {
      method: 'POST',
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
  if (!res.ok) {
    throw new NotifyError(
      provider,
      `HTTP ${res.status}: ${text.slice(0, 200)}`,
      res.status === 429 || res.status >= 500,
    );
  }
  return { status: res.status, json };
}

/** International digits without the plus, as most gateways want. */
export function digitsOnly(e164: string, provider: string): string {
  const d = e164.replace(/^\+/, '');
  if (!/^[1-9]\d{7,14}$/.test(d))
    throw new NotifyError(provider, 'not an international number', false);
  return d;
}
