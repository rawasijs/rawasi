import type { JobContext } from '@rawasi/nest-jobs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { testEnv } from '../../common/tests/fixtures';
import type { ICmsSettingsRepository } from '../../settings/interfaces/settings.repository.interface';
import { IndexNow, INDEXNOW_ENDPOINT, isPublicSite } from '../indexnow/indexnow';
import { IndexNowHandler } from '../indexnow/indexnow.handler';

const NOW = new Date('2026-12-21T09:00:00Z');
const env = { ...testEnv(), SITE_URL: 'https://acme.sa' };
const ctx = { name: 'cms-indexnow', id: '1', attempt: 1 } as unknown as JobContext;

function made(seo: object | null) {
  const settings = {
    find: vi.fn().mockResolvedValue(seo ? { seo } : null),
    saveSeo: vi.fn(),
  };
  const indexNow = new IndexNow(
    { enqueue: vi.fn() },
    settings as unknown as ICmsSettingsRepository,
    env,
    () => NOW,
  );
  return { settings, indexNow, handler: new IndexNowHandler(indexNow, env) };
}

describe('IndexNow', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('makes its key once and keeps it with the search settings', async () => {
    const { settings, indexNow } = made({ hideSite: false });
    const key = await indexNow.key();
    expect(key).toMatch(/^[a-f0-9]{32}$/);
    expect(settings.saveSeo).toHaveBeenCalledWith(expect.objectContaining({ indexNowKey: key }));
    const kept = made({ indexNowKey: 'a'.repeat(32) });
    expect(await kept.indexNow.key()).toBe('a'.repeat(32));
    expect(kept.settings.saveSeo).not.toHaveBeenCalled();
    expect(await made({ indexNow: false }).indexNow.key()).toBeNull();
  });

  it('sends the addresses with the key, and gives up only on a refusal', async () => {
    const fetch = vi.fn().mockResolvedValue(new Response(null, { status: 202 }));
    vi.stubGlobal('fetch', fetch);
    const { handler } = made({ indexNowKey: 'b'.repeat(32) });
    await handler.handle({ urls: ['https://acme.sa/x'] }, ctx);
    expect(fetch.mock.calls[0]![0]).toBe(INDEXNOW_ENDPOINT);
    expect(JSON.parse((fetch.mock.calls[0]![1] as RequestInit).body as string)).toEqual({
      host: 'acme.sa',
      key: 'b'.repeat(32),
      keyLocation: 'https://acme.sa/indexnow.txt',
      urlList: ['https://acme.sa/x'],
    });
    fetch.mockResolvedValue(new Response(null, { status: 403 }));
    await expect(handler.handle({ urls: ['https://acme.sa/x'] }, ctx)).rejects.toMatchObject({
      name: 'PermanentJobError',
    });
    fetch.mockResolvedValue(new Response(null, { status: 503 }));
    await expect(handler.handle({ urls: ['https://acme.sa/x'] }, ctx)).rejects.not.toMatchObject({
      name: 'PermanentJobError',
    });
  });

  it('sends nothing for a site on this machine or without HTTPS', () => {
    expect(isPublicSite('https://acme.sa')).toBe(true);
    for (const url of ['http://acme.sa', 'https://localhost:5174', 'https://127.0.0.1', 'nope'])
      expect(isPublicSite(url)).toBe(false);
  });
});
