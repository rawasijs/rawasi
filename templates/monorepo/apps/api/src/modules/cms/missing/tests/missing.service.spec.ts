import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsMissingRepository } from '../interfaces/missing.repository.interface';
import { CmsMissingService, MISSING_MAX } from '../missing.service';

describe('CmsMissingService', () => {
  let repo: Mocked<ICmsMissingRepository>;
  let service: CmsMissingService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      count: vi.fn().mockResolvedValue(0),
      countAgain: vi.fn().mockResolvedValue(false),
      add: vi.fn().mockResolvedValue(undefined),
      dropLeast: vi.fn().mockResolvedValue(undefined),
      delete: vi.fn().mockResolvedValue(true),
      deletePath: vi.fn().mockResolvedValue(undefined),
      deleteBefore: vi.fn().mockResolvedValue(3),
    };
    service = new CmsMissingService(repo as unknown as ICmsMissingRepository, () => NOW);
  });

  it('counts an address as a redirect reads it, and nothing that says who asked', async () => {
    await service.record({
      path: '/%D9%82%D8%AF%D9%8A%D9%85/?utm_source=x',
      referrer: 'https://example.com/links?user=sara#top',
    });
    expect(repo.add).toHaveBeenCalledWith('/قديم', 'https://example.com/links', NOW);
    repo.countAgain.mockResolvedValue(true);
    await service.record({ path: '/قديم', referrer: 'android-app://x' });
    expect(repo.countAgain).toHaveBeenLastCalledWith('/قديم', null, NOW);
    expect(repo.add).toHaveBeenCalledTimes(1);
  });

  it.each([
    '/',
    'old',
    '/wp-login.php',
    '/.env',
    '/.git/config',
    '/favicon.ico',
    '/backup.zip',
    '/index.php',
    `/${'a'.repeat(400)}`,
  ])('leaves out what no visitor lost: %s', async (path) => {
    await service.record({ path });
    expect(repo.countAgain).not.toHaveBeenCalled();
    expect(repo.add).not.toHaveBeenCalled();
  });

  it('counts a previous site’s script page when a page led there', async () => {
    await service.record({ path: '/services.php', referrer: 'https://example.com/' });
    expect(repo.add).toHaveBeenCalledWith('/services.php', 'https://example.com/', NOW);
  });

  it('keeps no more than its most: the least asked for makes room', async () => {
    repo.count.mockResolvedValue(MISSING_MAX);
    await service.record({ path: '/new' });
    expect(repo.dropLeast).toHaveBeenCalledTimes(1);
    expect(repo.add).toHaveBeenCalledTimes(1);
  });

  it('forgets what nobody asked for in 90 days', async () => {
    await expect(service.prune()).resolves.toBe(3);
    expect(repo.deleteBefore).toHaveBeenCalledWith(new Date(NOW.getTime() - 90 * 86_400_000));
  });

  it('says when there is none to take off', async () => {
    repo.delete.mockResolvedValue(false);
    await expect(service.remove('m1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND' })],
    });
  });
});
