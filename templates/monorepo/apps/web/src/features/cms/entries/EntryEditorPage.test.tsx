import { HttpError } from '@rawasi/http';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsPost } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsPostEditorPage } from '../CmsEntriesPages';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      posts: {
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        publish: vi.fn(),
        unpublish: vi.fn(),
        archive: vi.fn(),
        revisions: vi.fn(),
        restore: vi.fn(),
        preview: vi.fn(),
        lookup: vi.fn(),
      },
      media: { list: vi.fn(), upload: vi.fn() },
    },
    site: { details: vi.fn().mockRejectedValue(new Error('offline')) },
  },
}));

const saved = (over: Partial<CmsPost> = {}): CmsPost => ({
  id: 'p1',
  locale: 'ar',
  slug: 'من-نحن',
  title: 'من نحن',
  summary: null,
  blocks: [{ type: 'paragraph', text: 'نص' }],
  media: [],
  status: 'draft',
  state: 'draft',
  publishedAt: null,
  seoTitle: null,
  seoDescription: null,
  noindex: false,
  cover: null,
  translationOf: null,
  translations: [],
  translationOfId: null,
  translatedTo: [],
  version: 3,
  url: 'https://acme.sa/x',
  updatedBy: null,
  author: null,
  readingMinutes: 1,
  category: null,
  tags: [],
  featured: false,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});

const httpError = (status: number, code: string, field?: string) =>
  new HttpError({
    status,
    code,
    message: 'x',
    errors: [{ code, message: 'x', ...(field ? { field } : {}) }],
  });

describe('the post editor', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.posts)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.posts.revisions).mockResolvedValue({
      data: [],
      meta: { total: 0, page: 1, limit: 20, totalPages: 0 },
    });
  });

  it('writes a new post from a title and blocks, then opens it', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.posts.create).mockResolvedValue(saved({ version: 1 }));
    renderScreen(<CmsPostEditorPage />, { path: '/cms/posts/new' });
    await userEvent.type(screen.getByLabelText('العنوان'), 'من نحن');
    await userEvent.click(screen.getByRole('button', { name: '+ فقرة' }));
    const block = screen.getByRole('listitem', { name: 'القسم 1: فقرة' });
    await userEvent.type(within(block).getByLabelText('النص'), 'شركة سعودية');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ المسودة' }));
    await waitFor(() =>
      expect(api.cms.posts.create).toHaveBeenCalledWith({
        title: 'من نحن',
        summary: null,
        blocks: [{ type: 'paragraph', text: 'شركة سعودية' }],
        seoTitle: null,
        seoDescription: null,
        noindex: false,
        coverId: null,
        translationOfId: null,
        categoryId: null,
        tags: [],
        featured: false,
        locale: 'ar',
      }),
    );
    expect(await screen.findByText('أُنشئت المسودة.')).toBeInTheDocument();
  });

  it('saves the version it opened, and shows a block’s error under its field', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.posts.get).mockResolvedValue(saved());
    vi.mocked(api.cms.posts.update).mockRejectedValue(
      httpError(400, 'CMS_BLOCK_INVALID', 'blocks.0.text'),
    );
    renderScreen(<CmsPostEditorPage />, { path: '/cms/posts/:id', at: '/cms/posts/p1' });
    const title = await screen.findByLabelText('العنوان');
    await userEvent.type(title, ' وقيمنا');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.cms.posts.update).toHaveBeenCalledWith(
        'p1',
        expect.objectContaining({ title: 'من نحن وقيمنا', version: 3 }),
      ),
    );
    const block = screen.getByRole('listitem', { name: 'القسم 1: فقرة' });
    expect(within(block).getByText('x')).toBeInTheDocument();
  });

  it('offers to open again what someone else saved meanwhile', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.posts.get)
      .mockResolvedValueOnce(saved())
      .mockResolvedValueOnce(saved({ title: 'جديد', version: 4 }));
    vi.mocked(api.cms.posts.update).mockRejectedValue(httpError(409, 'CMS_EDIT_CONFLICT'));
    renderScreen(<CmsPostEditorPage />, { path: '/cms/posts/:id', at: '/cms/posts/p1' });
    await userEvent.type(await screen.findByLabelText('العنوان'), '!');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(await screen.findByText(/عدّلها شخص آخر/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'افتحها من جديد' }));
    expect(await screen.findByDisplayValue('جديد')).toBeInTheDocument();
  });

  it('publishes a saved post, never one with changes not saved', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.posts.get).mockResolvedValue(saved());
    vi.mocked(api.cms.posts.publish).mockResolvedValue(
      saved({ status: 'published', state: 'published', publishedAt: '2026-12-16T09:00:00Z' }),
    );
    renderScreen(<CmsPostEditorPage />, { path: '/cms/posts/:id', at: '/cms/posts/p1' });
    const publish = await screen.findByRole('button', { name: 'انشر الآن' });
    await userEvent.type(screen.getByLabelText('العنوان'), '!');
    expect(publish).toBeDisabled();
    await userEvent.type(screen.getByLabelText('العنوان'), '{Backspace}');
    expect(publish).toBeEnabled();
    await userEvent.click(publish);
    await waitFor(() => expect(api.cms.posts.publish).toHaveBeenCalledWith('p1', {}));
    expect(await screen.findByText('نُشرت.')).toBeInTheDocument();
  });

  it('wraps the selected words in bold markers', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.posts.get).mockResolvedValue(
      saved({ blocks: [{ type: 'paragraph', text: 'مرحبا بكم' }] }),
    );
    renderScreen(<CmsPostEditorPage />, { path: '/cms/posts/:id', at: '/cms/posts/p1' });
    const block = await screen.findByRole('listitem', { name: 'القسم 1: فقرة' });
    const text = within(block).getByLabelText<HTMLTextAreaElement>('النص');
    text.setSelectionRange(6, 9);
    fireEvent.click(within(block).getByRole('button', { name: 'غامق' }));
    expect(text.value).toBe('مرحبا **بكم**');
  });

  it('moves and removes blocks', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.posts.get).mockResolvedValue(
      saved({
        blocks: [
          { type: 'paragraph', text: 'أولى' },
          { type: 'heading', level: 2, text: 'ثانية' },
        ],
      }),
    );
    renderScreen(<CmsPostEditorPage />, { path: '/cms/posts/:id', at: '/cms/posts/p1' });
    await userEvent.click(await screen.findByRole('button', { name: 'انقل القسم 2 لأعلى' }));
    expect(screen.getByRole('listitem', { name: 'القسم 1: عنوان' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احذف القسم 1' }));
    expect(screen.queryByRole('listitem', { name: /عنوان/ })).not.toBeInTheDocument();
    expect(screen.getByRole('listitem', { name: 'القسم 1: فقرة' })).toBeInTheDocument();
  });
});
