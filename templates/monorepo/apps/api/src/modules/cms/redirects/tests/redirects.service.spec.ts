import { Prisma } from '../../../../generated/prisma';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsRedirectsRepository } from '../interfaces/redirects.repository.interface';
import { CmsRedirectsService } from '../redirects.service';

const redirect = (fromPath: string, toPath: string) => ({
  id: 'r1',
  fromPath,
  toPath,
  createdAt: NOW,
  updatedAt: NOW,
});

describe('CmsRedirectsService', () => {
  let repo: Mocked<ICmsRedirectsRepository>;
  let service: CmsRedirectsService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(redirect('/a', '/b')),
      findByPath: vi.fn().mockResolvedValue(null),
      create: vi.fn((d: { fromPath: string; toPath: string }) =>
        Promise.resolve(redirect(d.fromPath, d.toPath)),
      ),
      update: vi.fn((_id: string, d: { fromPath: string; toPath: string }) =>
        Promise.resolve(redirect(d.fromPath, d.toPath)),
      ),
      delete: vi.fn(),
    };
    service = new CmsRedirectsService(repo as unknown as ICmsRedirectsRepository);
  });

  it('stores paths as they are matched', async () => {
    await service.create({ fromPath: '/Old-Page/?utm=x', toPath: '/%D8%AC%D8%AF%D9%8A%D8%AF/' });
    expect(repo.create).toHaveBeenCalledWith({ fromPath: '/Old-Page', toPath: '/جديد' });
  });

  it('refuses what is not a path, a target that is not a link, and a loop', async () => {
    await expect(service.create({ fromPath: 'old', toPath: '/x' })).rejects.toMatchObject({
      items: [expect.objectContaining({ field: 'fromPath' })],
    });
    await expect(
      service.create({ fromPath: '/old', toPath: 'javascript:x' }),
    ).rejects.toMatchObject({ items: [expect.objectContaining({ field: 'toPath' })] });
    await expect(service.update('r1', { toPath: '/a/' })).rejects.toMatchObject({
      items: [expect.objectContaining({ field: 'toPath' })],
    });
  });

  it('answers a taken address with its code', async () => {
    repo.create.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('dup', { code: 'P2002', clientVersion: 'x' }),
    );
    await expect(service.create({ fromPath: '/a', toPath: '/b' })).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_REDIRECT_TAKEN', field: 'fromPath' })],
    });
  });

  it('reads one, and says when there is none', async () => {
    await expect(service.get('r1')).resolves.toMatchObject({ fromPath: '/a', toPath: '/b' });
    repo.findById.mockResolvedValue(null);
    await expect(service.get('r2')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'NOT_FOUND' })],
    });
  });

  it('resolves an address the way it was stored', async () => {
    repo.findByPath.mockResolvedValue(redirect('/قديم', '/new'));
    expect(await service.resolve('/%D9%82%D8%AF%D9%8A%D9%85/?a=1')).toBe('/new');
    expect(repo.findByPath).toHaveBeenCalledWith('/قديم');
    expect(await service.resolve('not-a-path')).toBeNull();
  });
});
