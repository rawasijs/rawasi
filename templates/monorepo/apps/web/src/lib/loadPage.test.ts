import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadPage, PageLoadError, reloadOnce } from './loadPage';

const NOW = Date.parse('2026-12-24T09:00:00Z');
const MINUTE = 60_000;
const reload = vi.fn();
const answer = vi.fn();

describe('a page whose file did not arrive', () => {
  beforeEach(() => {
    sessionStorage.clear();
    reload.mockReset();
    answer.mockReset().mockResolvedValue(new Response('<!doctype html>'));
    vi.stubGlobal('location', { reload });
    vi.stubGlobal('fetch', answer);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('is told apart from one that broke, whatever the browser says', async () => {
    await expect(loadPage(() => Promise.resolve('page'))).resolves.toBe('page');
    const cause = new TypeError('Importing a module script failed.');
    const failed = loadPage(() => Promise.reject(cause));
    await expect(failed).rejects.toBeInstanceOf(PageLoadError);
    await expect(failed).rejects.toMatchObject({ cause });
  });

  it('loads the app again once, not in a loop, and again for a later release', async () => {
    await expect(reloadOnce(NOW)).resolves.toBe(true);
    await expect(reloadOnce(NOW + MINUTE)).resolves.toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
    await expect(reloadOnce(NOW + 60 * MINUTE)).resolves.toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('stays where it is while the app cannot be reached, and may try later', async () => {
    answer.mockRejectedValueOnce(new TypeError('offline'));
    await expect(reloadOnce(NOW)).resolves.toBe(false);
    answer.mockResolvedValueOnce(new Response('', { status: 502 }));
    await expect(reloadOnce(NOW)).resolves.toBe(false);
    expect(reload).not.toHaveBeenCalled();
    await expect(reloadOnce(NOW)).resolves.toBe(true);
  });
});
