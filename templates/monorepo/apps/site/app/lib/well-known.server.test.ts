import { describe, expect, it, vi } from 'vitest';
import { wellKnown } from './well-known.server';

const answering = (status: number) =>
  vi.fn<typeof fetch>(() => Promise.resolve(new Response('{"issuer":"x"}', { status })));

describe('wellKnown', () => {
  it('passes on how to sign in to the API', async () => {
    const asked = answering(200);
    const answer = await wellKnown('oauth-protected-resource/api/v1/mcp', asked);
    expect(asked.mock.lastCall![0]).toBe(
      'http://localhost:3000/.well-known/oauth-protected-resource/api/v1/mcp',
    );
    expect(await answer.json()).toEqual({ issuer: 'x' });
  });

  it('passes on nothing else', async () => {
    const asked = answering(200);
    for (const path of ['security.txt', 'oauth-/../api/v1/users', 'oauth-x?y=1', ''])
      expect((await wellKnown(path, asked)).status).toBe(404);
    expect(asked).not.toHaveBeenCalled();
    expect((await wellKnown('oauth-authorization-server', answering(500))).status).toBe(404);
  });
});
