import { MemoryStorageDriver } from '@rawasi/storage';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub, TX } from '../../../trash/tests/trash.stub';
import { MediaUrls } from '../../common/media-urls';
import { mediaRow, NOW, testEnv, type Mocked } from '../../common/tests/fixtures';
import type { ICmsMediaRepository } from '../interfaces/media.repository.interface';
import { CmsMediaService } from '../media.service';

const png = (w: number, h: number) => {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.write('IHDR', 12, 'ascii');
  b.writeUInt32BE(w, 16);
  b.writeUInt32BE(h, 20);
  return b;
};

describe('CmsMediaService', () => {
  let repo: Mocked<ICmsMediaRepository>;
  let storage: MemoryStorageDriver;
  let service: CmsMediaService;
  let trash: ReturnType<typeof trashStub>;

  beforeEach(() => {
    repo = {
      findPage: vi.fn(),
      findById: vi.fn().mockResolvedValue(mediaRow()),
      findByKey: vi.fn(),
      create: vi.fn((data: object) => Promise.resolve(mediaRow(data))),
      update: vi.fn((_id: string, data: object) => Promise.resolve(mediaRow(data))),
      delete: vi.fn(),
      usage: vi.fn().mockResolvedValue({ pages: 0, posts: 0, shared: 0, logo: false, films: 0 }),
      showing: vi.fn((kind: string, { take }: { take: number }) =>
        Promise.resolve(
          Array.from({ length: take }, (_, i) => ({
            ...{ id: `${kind}${i}`, title: kind, locale: 'ar' },
          })),
        ),
      ),
    };
    storage = new MemoryStorageDriver();
    const env = testEnv({ MEDIA_MAX_MB: '1' });
    trash = trashStub();
    service = new CmsMediaService(
      repo as unknown as ICmsMediaRepository,
      storage,
      new MediaUrls(env),
      env,
      () => NOW,
      trash,
    );
  });

  it('stores an image under a key of its own, sized', async () => {
    const saved = await service.upload(
      { buffer: png(640, 480), originalname: 'a.png', size: 33 },
      { alt: 'صورة' },
    );
    const [key] = [...storage.files.keys()];
    expect(key).toMatch(/^cms\/2026\/12\/[0-9a-f-]{36}\.png$/);
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        key,
        mime: 'image/png',
        width: 640,
        height: 480,
        alt: 'صورة',
        name: 'a.png',
      }),
    );
    expect(saved.url).toBe(`https://cdn.acme.sa/media/${key}`);
    // Too long a name is cut, never through an emoji: no database keeps half of one.
    const name = `${'x'.repeat(199)}😀.png`;
    await service.upload({ buffer: png(1, 1), originalname: 'a.png', size: 33 }, { name });
    expect(repo.create).toHaveBeenLastCalledWith(
      expect.objectContaining({ name: 'x'.repeat(199) }),
    );
  });

  it('takes an SVG as a drawing alone, sized by what it says', async () => {
    const svg = (words: string) =>
      Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 40">${words}</svg>`);
    const upload = (buffer: Buffer) =>
      service.upload({ buffer, originalname: 'رخصة.svg', size: buffer.length }, {});
    await upload(svg('<script>alert(1)</script><path d="M0 0h1"/>'));
    const [key] = [...storage.files.keys()];
    expect(key).toMatch(/^cms\/2026\/12\/[0-9a-f-]{36}\.svg$/);
    const kept = Buffer.from((await storage.get(key!))!).toString();
    expect(kept).toContain('<path d="M0 0h1">');
    expect(kept).not.toContain('script');
    expect(repo.create).toHaveBeenCalledWith(
      expect.objectContaining({
        mime: 'image/svg+xml',
        name: 'رخصة.svg',
        width: 80,
        height: 40,
        size: kept.length,
      }),
    );
    await expect(upload(svg('<g>'))).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'SVG_UNREADABLE', field: 'file' })],
    });
    await expect(upload(svg(' '.repeat(1024 * 1024)))).rejects.toMatchObject({ status: 413 });
    expect(storage.files.size).toBe(1);
  });

  it('refuses no file, a wrong type and a big one; leaves no file without a row', async () => {
    await expect(service.upload(undefined, {})).rejects.toMatchObject({ status: 400 });
    await expect(
      service.upload({ buffer: Buffer.from('<html/>'), originalname: 'x.svg', size: 7 }, {}),
    ).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'FILE_TYPE_NOT_ALLOWED', field: 'file' })],
    });
    const big = Buffer.concat([png(1, 1), Buffer.alloc(1024 * 1024)]);
    await expect(
      service.upload({ buffer: big, originalname: 'big.png', size: big.length }, {}),
    ).rejects.toMatchObject({ status: 413 });
    repo.create.mockRejectedValue(new Error('db down'));
    await expect(
      service.upload({ buffer: png(1, 1), originalname: 'a.png', size: 33 }, {}),
    ).rejects.toThrow('db down');
    expect(storage.files.size).toBe(0);
  });

  it('keeps a file the site shows, deletes one it does not', async () => {
    repo.usage.mockResolvedValue({ pages: 1, posts: 0, shared: 0, logo: true });
    await expect(service.remove('m1')).rejects.toMatchObject({
      items: [
        expect.objectContaining({
          code: 'CMS_MEDIA_IN_USE',
          meta: { pages: 1, posts: 0, shared: 0, logo: true },
        }),
      ],
    });
    repo.usage.mockResolvedValue({ pages: 0, posts: 0, shared: 0, logo: false });
    await storage.put('cms/2026/12/m1.png', new Uint8Array([1]), { contentType: 'image/png' });
    await service.remove('m1');
    expect(repo.delete).toHaveBeenCalledWith('m1', TX);
    // Its file waits in the storage, until it is gone from the trash too.
    expect(trash.kept).toMatchObject([{ id: 'm1', files: ['cms/2026/12/m1.png'] }]);
    expect(await storage.get('cms/2026/12/m1.png')).not.toBeNull();
    service.onModuleInit();
    await trash.hooks.mock.calls[0]![1].purge!(['cms/2026/12/m1.png']);
    expect(storage.files.size).toBe(0);
  });

  it('names what shows a file, a page of it at a time, reading only the lists on it', async () => {
    repo.usage.mockResolvedValue({ pages: 3, posts: 4, shared: 0, logo: true, films: 0 });
    const first = await service.uses('m1', { page: 1, limit: 3 });
    expect(first.meta).toMatchObject({ total: 8, totalPages: 3 });
    expect(first.data.map((u) => u.kind)).toEqual(['look', 'page', 'page']);
    expect(first.data[0]).toEqual({ kind: 'look', title: null, locale: null, id: null });
    expect(repo.showing).toHaveBeenCalledTimes(1);
    const second = await service.uses('m1', { page: 2, limit: 3 });
    expect(second.data.map((u) => u.kind)).toEqual(['page', 'post', 'post']);
    expect(repo.showing).toHaveBeenLastCalledWith('post', { id: 'm1', skip: 0, take: 2 });
    repo.findById.mockResolvedValue(null);
    await expect(service.uses('m1', { page: 1, limit: 3 })).rejects.toMatchObject({ status: 404 });
  });

  it('changes alt text and name only', async () => {
    await service.update('m1', { alt: 'جديد' });
    expect(repo.update).toHaveBeenCalledWith('m1', { alt: 'جديد' });
  });
});
