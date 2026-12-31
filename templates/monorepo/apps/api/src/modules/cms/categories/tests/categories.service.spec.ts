import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub } from '../../../trash/tests/trash.stub';
import { testEnv, NOW, type Mocked } from '../../common/tests/fixtures';
import { CmsCategoriesService } from '../categories.service';
import type {
  CategoryRow,
  ICmsCategoriesRepository,
} from '../interfaces/categories.repository.interface';

const category = (over: Partial<CategoryRow> = {}): CategoryRow => ({
  searchText: null,
  id: 'c1',
  locale: 'ar',
  slug: 'news',
  name: 'الأخبار',
  description: null,
  createdAt: NOW,
  updatedAt: NOW,
  postsCount: 0,
  ...over,
});

describe('CmsCategoriesService', () => {
  let repo: Mocked<ICmsCategoriesRepository>;
  let service: CmsCategoriesService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [category()], total: 1 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(category()),
      takenSlugs: vi.fn().mockResolvedValue([]),
      create: vi.fn().mockResolvedValue({ id: 'c1' }),
      update: vi.fn(),
      delete: vi.fn(),
    };
    service = new CmsCategoriesService(
      repo as unknown as ICmsCategoriesRepository,
      testEnv(),
      trashStub(),
    );
  });

  it('names its slug after the name, numbered when taken', async () => {
    repo.takenSlugs.mockResolvedValue(['الأخبار']);
    await service.create({ name: 'الأخبار' });
    expect(repo.create).toHaveBeenCalledWith({
      locale: 'ar',
      slug: 'الأخبار-2',
      name: 'الأخبار',
      description: null,
    });
    await expect(service.create({ name: 'x', slug: 'الأخبار' })).rejects.toMatchObject({
      status: 409,
    });
    await expect(service.create({ name: 'x', slug: 'Not ok' })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('gives each its address on the site', async () => {
    const list = await service.list({ page: 1, limit: 20, locale: 'ar' });
    expect(list.data[0]!.url).toBe('https://acme.sa/blog/category/news');
  });

  it('changes only what is sent, and keeps a category holding posts', async () => {
    await service.update('c1', { description: 'كل الأخبار' });
    expect(repo.update).toHaveBeenCalledWith('c1', { description: 'كل الأخبار' });
    repo.findById.mockResolvedValue(category({ postsCount: 3 }));
    await expect(service.remove('c1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_CATEGORY_IN_USE', meta: { postsCount: 3 } })],
    });
    repo.findById.mockResolvedValue(null);
    await expect(service.get('c9')).rejects.toMatchObject({ status: 404 });
  });
});
