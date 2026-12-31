import { trashStub } from '../../../trash/tests/trash.stub';
import { Prisma } from '../../../../generated/prisma';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { linksService, NOW, type Mocked } from '../../common/tests/fixtures';
import type { ICmsLinksService } from '../../links/interfaces/links.service.interface';
import type { ICmsMissingRepository } from '../../missing/interfaces/missing.repository.interface';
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
  let missing: Mocked<Pick<ICmsMissingRepository, 'deletePath'>>;
  let links: Mocked<ICmsLinksService>;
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
    missing = { deletePath: vi.fn().mockResolvedValue(undefined) };
    links = linksService();
    service = new CmsRedirectsService(
      repo as unknown as ICmsRedirectsRepository,
      missing as unknown as ICmsMissingRepository,
      links as unknown as ICmsLinksService,
      trashStub(),
    );
  });

  it('stores paths as they are matched', async () => {
    await service.create({ fromPath: '/Old-Page/?utm=x', toPath: '/%D8%AC%D8%AF%D9%8A%D8%AF/' });
    expect(repo.create).toHaveBeenCalledWith({ fromPath: '/Old-Page', toPath: '/جديد' });
    // It is off the list of what is asked for in vain.
    expect(missing.deletePath).toHaveBeenCalledWith('/Old-Page');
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

  it('says what each opens on the site, asked for once', async () => {
    const target = { path: '/b', kind: 'page', title: 'ب', state: 'draft', locale: 'ar', id: 'p1' };
    repo.findPage.mockResolvedValue({
      rows: [redirect('/a', '/b?x=1'), redirect('/c', 'https://a.sa/b')],
      total: 2,
    });
    links.targetsOf.mockResolvedValue([target]);
    const { data } = await service.list({ page: 1, limit: 20 });
    expect(data.map((r) => r.target)).toEqual([target, null]);
    expect(links.targetsOf).toHaveBeenCalledExactlyOnceWith(['/b?x=1', 'https://a.sa/b']);
  });

  it('resolves an address the way it was stored', async () => {
    repo.findByPath.mockResolvedValue(redirect('/قديم', '/new'));
    expect(await service.resolve('/%D9%82%D8%AF%D9%8A%D9%85/?a=1')).toBe('/new');
    expect(repo.findByPath).toHaveBeenCalledWith('/قديم');
    expect(await service.resolve('not-a-path')).toBeNull();
    // `/%00`, asked for by what looks for ways in: no database keeps such a path.
    expect(await service.resolve('/%00')).toBeNull();
    expect(repo.findByPath).toHaveBeenCalledTimes(1);
  });
});
