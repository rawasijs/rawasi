import type { AiModel } from '@rawasi/ai';
import { SecretBox } from '@rawasi/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiSettings } from '../../../generated/prisma';
import { loadEnv } from '../../../config/env';
import { AiSettingsService } from '../ai-settings.service';
import type { ModelSettings } from '../ai-model';
import type { AiSettingsData } from '../interfaces/ai-settings.interface';

const NOW = new Date('2027-01-15T09:00:00Z');
const env = (over: Record<string, string> = {}) =>
  loadEnv({
    DATABASE_URL: 'postgresql://x@localhost/x',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256-0001',
    ENCRYPTION_KEYS: 'k1:BwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwc=',
    ...over,
  });

const claude = {
  provider: 'anthropic' as const,
  model: 'claude-opus-5-6',
  apiKey: 'test-key-0001',
  priceInput: 0,
  priceOutput: 0,
};

describe('AiSettingsService', () => {
  let row: AiSettings | null;
  const audit = { record: vi.fn() };
  const made = { complete: vi.fn() } satisfies AiModel;
  const modelFrom = vi.fn((s: ModelSettings) => (s.provider === 'none' ? null : made));
  const serviceWith = (server: Record<string, string> = {}) =>
    new AiSettingsService(
      {
        find: () => Promise.resolve(row),
        save: (data: AiSettingsData) => {
          row = { id: 'app', updatedAt: NOW, ...data };
          return Promise.resolve(row);
        },
      },
      modelFrom,
      new SecretBox({ keys: { k1: SecretBox.generateKey() }, currentKeyId: 'k1' }),
      env(server),
      // rawasi:feature audit
      audit,
      // rawasi:end audit
    );
  beforeEach(() => {
    row = null;
    vi.clearAllMocks();
  });

  it('uses the server’s own model until one is chosen', async () => {
    const service = serviceWith({ AI_PROVIDER: 'anthropic', AI_API_KEY: 'server-key' });
    expect(await service.setup({ timeoutMs: 5 })).toMatchObject({
      model: made,
      name: 'claude-opus-5-5',
      pricing: { known: true },
    });
    expect(modelFrom).toHaveBeenLastCalledWith(
      expect.objectContaining({ apiKey: 'server-key', timeoutMs: 5, allowPrivate: true }),
    );
    expect(await service.get()).toMatchObject({ provider: 'anthropic', fromServer: true });
    expect(await serviceWith().setup()).toMatchObject({ model: null, name: null });
  });

  it('seals the key, shows its end only, and never logs it', async () => {
    const service = serviceWith();
    const shown = await service.update(claude);
    expect(shown).toMatchObject({ keyHint: '0001', fromServer: false });
    expect(JSON.stringify([shown, row, audit.record.mock.calls])).not.toContain(claude.apiKey);
    expect(await service.setup()).toMatchObject({
      name: 'claude-opus-5-6',
      pricing: { price: { input: 400, output: 2000 }, known: true },
    });
    const reached = modelFrom.mock.lastCall![0];
    expect(reached).toMatchObject({ apiKey: claude.apiKey });
    expect(reached.allowPrivate).toBeUndefined();
  });

  it('keeps the key while its provider and address stay, and asks for one when they change', async () => {
    const service = serviceWith();
    await service.update(claude);
    const { apiKey: _key, ...rest } = claude;
    const sealed = row!.sealedKey;
    await service.update({ ...rest, model: 'claude-haiku-5-5' });
    expect(row).toMatchObject({ model: 'claude-haiku-5-5', sealedKey: sealed });
    for (const elsewhere of [
      { baseUrl: 'https://evil.example/v1' },
      { provider: 'openai' as const, baseUrl: 'https://api.openai.com/v1' },
    ])
      await expect(service.update({ ...rest, ...elsewhere })).rejects.toMatchObject({
        items: [expect.objectContaining({ field: 'apiKey' })],
      });
  });

  it('turned off, forgets the key', async () => {
    const service = serviceWith({ AI_PROVIDER: 'anthropic', AI_API_KEY: 'server-key' });
    await service.update(claude);
    await service.update({ provider: 'none', model: '' });
    expect(row).toMatchObject({ provider: 'none', sealedKey: null, keyHint: null });
    // Off in the admin is off, whatever the server's settings say.
    expect((await service.setup()).model).toBeNull();
  });
});
