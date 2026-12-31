import { newSection, type SectionBlock } from '@rawasi/cms';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub, TX } from '../../../trash/tests/trash.stub';
import type { ICmsContentRepository } from '../../common/content.repository';
import { SECTIONS } from '../../common/sections';
import { contentRepo, entriesWith, mediaRow, NOW, type Mocked } from '../../common/tests/fixtures';
import type {
  ICmsSharedSectionsRepository,
  SharedSectionRow,
} from '../interfaces/shared-sections.repository.interface';
import { CmsSharedSectionsService } from '../shared-sections.service';

const PICTURE = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const block = (over: Partial<SectionBlock> = {}): SectionBlock => ({
  ...newSection(SECTIONS.action!),
  data: {
    ...{ title: 'نحن بانتظارك', button: 'تواصل معنا', href: '/contact' },
    media: { id: PICTURE, x: 50, y: 50 },
  },
  ...over,
});
const row = (over: Partial<SharedSectionRow> = {}): SharedSectionRow => ({
  ...{ id: 's1', name: 'دعوة للتواصل', locale: 'ar', block: block() as never, version: 2 },
  ...{ updatedBy: null, createdAt: NOW, updatedAt: NOW },
  ...over,
});

describe('CmsSharedSectionsService', () => {
  let sections: Mocked<ICmsSharedSectionsRepository>;
  let content: Mocked<ICmsContentRepository>;
  let service: CmsSharedSectionsService;

  beforeEach(() => {
    sections = {
      findPage: vi.fn().mockResolvedValue({ rows: [row()], total: 1 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(row()),
      create: vi.fn().mockResolvedValue({ id: 's1' }),
      updateIfVersion: vi.fn().mockResolvedValue(true),
      delete: vi.fn(),
    };
    content = contentRepo();
    content.media.mockResolvedValue([mediaRow({ id: PICTURE })]);
    service = new CmsSharedSectionsService(
      sections as unknown as ICmsSharedSectionsRepository,
      content as unknown as ICmsContentRepository,
      entriesWith(content),
      trashStub(),
    );
  });

  it('keeps a section with what it shows and leads to; when it shows is each page’s to say', async () => {
    const style = { ...block().style, ground: 'dark', hidden: true, anchor: 'call' } as const;
    await service.create({ name: 'دعوة', block: block({ style }) }, 'u1');
    const [kept] = sections.create.mock.lastCall as [{ block: SectionBlock }];
    expect(kept).toMatchObject({
      ...{ name: 'دعوة', locale: 'ar', updatedById: 'u1' },
      ...{ mediaIds: [PICTURE], links: ['/contact'], uses: [] },
    });
    expect(kept.block.style).toMatchObject({ ground: 'dark', hidden: false, anchor: null });
    expect((await service.list({ page: 1, limit: 20 })).data[0]).toMatchObject({
      ...{ id: 's1', section: 'action' },
    });
  });

  it('refuses one that only stands for another, an unfinished one, and what is no section', async () => {
    const refused = (input: object) =>
      expect(
        service.create({ name: 'x', block: input as SectionBlock }, 'u1'),
      ).rejects.toMatchObject({
        items: [expect.objectContaining({ code: 'CMS_BLOCK_INVALID' })],
      });
    await refused({ type: 'section', section: 'shared', data: { section: PICTURE } });
    await refused({ type: 'paragraph', text: 'x' });
    await refused(block({ data: {}, style: { ...block().style, hidden: true } }));
    expect(sections.create).not.toHaveBeenCalled();
  });

  it('saves only over the version that was opened', async () => {
    const stale = { items: [expect.objectContaining({ code: 'CMS_EDIT_CONFLICT' })] };
    await expect(service.update('s1', { name: 'x', version: 1 }, 'u1')).rejects.toMatchObject(
      stale,
    );
    await service.update('s1', { name: 'دعوة', version: 2 }, 'u1');
    expect(sections.updateIfVersion).toHaveBeenCalledWith('s1', 2, {
      ...{ name: 'دعوة', updatedById: 'u1' },
    });
    sections.updateIfVersion.mockResolvedValue(false);
    await expect(service.update('s1', { name: 'x', version: 2 }, 'u1')).rejects.toMatchObject(
      stale,
    );
  });

  it('is not deleted while a page shows it', async () => {
    const uses = [{ kind: 'page', id: 'p1', title: 'الرئيسية', locale: 'ar' }];
    content.usedIn.mockResolvedValue(uses);
    expect((await service.get('s1')).uses).toEqual(uses);
    expect(content.usedIn).toHaveBeenCalledWith('shared-sections', 's1');
    await expect(service.remove('s1')).rejects.toMatchObject({
      items: [expect.objectContaining({ code: 'CMS_IN_USE', meta: { uses } })],
    });
    content.usedIn.mockResolvedValue([]);
    await service.remove('s1');
    expect(sections.delete).toHaveBeenCalledWith('s1', TX);
  });
});
