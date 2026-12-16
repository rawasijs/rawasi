import { vi } from 'vitest';

/** One answer from the stand-in provider: a status and a JSON body, or a failure to answer. */
export type FakeAnswer = { status?: number; body?: unknown } | Error;

export interface FakeCall {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: string | undefined;
}

/**
 * A `fetch` that answers in turn from a list, and keeps what it was asked. Running out of answers
 * fails the test, so every call a driver makes is one the test expected.
 */
export function fakeFetch(...answers: FakeAnswer[]) {
  const calls: FakeCall[] = [];
  const queue = [...answers];
  const fetchImpl = vi.fn((url: string, init: RequestInit = {}) => {
    calls.push({
      url,
      method: init.method ?? 'GET',
      headers: (init.headers ?? {}) as Record<string, string>,
      body: typeof init.body === 'string' ? init.body : undefined,
    });
    const next = queue.shift();
    if (next === undefined) return Promise.reject(new Error(`unexpected call to ${url}`));
    if (next instanceof Error) return Promise.reject(next);
    const text = next.body === undefined ? '' : JSON.stringify(next.body);
    const status = next.status ?? 200;
    // A 204 has no body at all, as a real server sends it.
    return Promise.resolve(new Response(status === 204 ? null : text, { status }));
  });
  return {
    fetch: fetchImpl as unknown as typeof fetch,
    calls,
    /** The JSON body of call `index`. */
    json: (index = 0): Record<string, unknown> =>
      JSON.parse(calls[index]?.body ?? 'null') as Record<string, unknown>,
    left: () => queue.length,
  };
}

/** A network failure, as `fetch` throws it. */
export const unreachable = () => new TypeError('fetch failed');
