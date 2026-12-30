import { afterEach, describe, expect, it, vi } from 'vitest';
import { modelFrom } from '../ai-model';
import { listModels } from '../model-list';

describe('modelFrom', () => {
  it('reaches no model while anything it needs is missing', () => {
    expect(modelFrom({ provider: 'none', model: 'm', apiKey: 'k' })).toBeNull();
    expect(modelFrom({ provider: 'anthropic', model: 'm' })).toBeNull();
    expect(modelFrom({ provider: 'openai', model: 'm', apiKey: 'k' })).toBeNull();
    expect(modelFrom({ provider: 'anthropic', model: 'm', apiKey: 'k' })).not.toBeNull();
    const openai = { provider: 'openai' as const, model: 'm', apiKey: 'k' };
    expect(modelFrom({ ...openai, baseUrl: 'https://api.openai.com/v1' })).not.toBeNull();
  });

  it('never calls an address of the server’s network that was written in the admin', async () => {
    const model = modelFrom({
      provider: 'openai',
      model: 'm',
      apiKey: 'k',
      baseUrl: 'https://169.254.169.254/v1',
    });
    await expect(model!.complete({ messages: [] })).rejects.toMatchObject({
      name: 'UrlNotAllowedError',
    });
  });
});

describe('listModels', () => {
  afterEach(() => vi.unstubAllGlobals());
  const answer = (body: unknown, status = 200) => {
    const asked = vi.fn((_url: string, _init: RequestInit) =>
      Promise.resolve(new Response(JSON.stringify(body), { status })),
    );
    vi.stubGlobal('fetch', asked);
    return asked;
  };
  const allowed = () => Promise.resolve();

  it('names those that write, the newest first', async () => {
    const asked = answer({
      data: [
        { id: 'models/old-chat', created: 1 },
        { id: 'new-chat', created: 2 },
        { id: 'text-embedding', created: 3 },
      ],
    });
    const list = { provider: 'openai' as const, baseUrl: 'https://api.example.com/v1/' };
    expect(await listModels({ ...list, apiKey: 'k' }, allowed)).toEqual(['new-chat', 'old-chat']);
    expect(asked.mock.calls[0]![0]).toBe('https://api.example.com/v1/models');
  });

  it('says what the provider refused with, and that a private address was not called', async () => {
    const asked = answer({}, 401);
    const claude = { provider: 'anthropic' as const, apiKey: 'k' };
    await expect(listModels(claude, allowed)).rejects.toMatchObject({ status: 401 });
    asked.mockClear();
    await expect(
      listModels({ provider: 'openai', baseUrl: 'https://127.0.0.1/v1', apiKey: 'k' }),
    ).rejects.toMatchObject({ status: null });
    expect(asked).not.toHaveBeenCalled();
  });
});
