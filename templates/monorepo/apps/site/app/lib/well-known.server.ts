import { env } from './env.server';

const TIMEOUT_MS = 10_000;

/**
 * Where a program (Claude, ChatGPT…) reads how to sign in: the API's answer, passed on, where the
 * site, the app and the API share one domain. Nothing else is said here.
 */
export async function wellKnown(path = '', fetcher: typeof fetch = fetch): Promise<Response> {
  if (!/^oauth-[a-z0-9/-]+$/.test(path)) return new Response('Not found', { status: 404 });
  const answer = await fetcher(`${new URL(env.API_URL).origin}/.well-known/${path}`, {
    redirect: 'manual',
    signal: AbortSignal.timeout(TIMEOUT_MS),
  }).catch(() => null);
  if (!answer?.ok) return new Response('Not found', { status: 404 });
  return new Response(await answer.text(), {
    headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' },
  });
}
