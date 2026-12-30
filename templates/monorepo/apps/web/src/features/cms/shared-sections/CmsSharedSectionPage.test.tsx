import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CORE_SECTIONS, newSection } from '@rawasi/cms';
import { HttpError } from '@rawasi/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsSharedSection, SectionDefinition } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsSharedSectionPage } from './CmsSharedSectionPage';
import { CmsSharedSectionsPage } from './CmsSharedSectionsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      sharedSections: {
        list: vi.fn(),
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        remove: vi.fn(),
      },
      sections: vi.fn(),
    },
  },
}));

const SITE = 'https://acme.sa';
const saved: CmsSharedSection = {
  ...{ id: 's1', name: 'دعوة للتواصل', locale: 'ar', section: 'action', version: 2 },
  block: {
    ...newSection(CORE_SECTIONS.action),
    data: { title: 'نحن بانتظارك', accent: '', text: '', button: '', href: '', media: null },
  },
  ...{ media: [], links: [], updatedBy: { id: 'u1', name: 'نورة' } },
  uses: [{ kind: 'page', id: 'p1', title: 'الرئيسية', locale: 'ar' }],
  ...{ createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z' },
};
const PATHS = ['/cms/shared-sections/new', '/cms/shared-sections/:id'];
const tools = () => screen.getByRole('complementary', { name: 'أدوات الصفحة' });

describe('the shared sections', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.sharedSections)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.sharedSections.get).mockResolvedValue(saved);
    vi.mocked(api.cms.sharedSections.list).mockResolvedValue({
      data: [saved],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(api.cms.sections).mockResolvedValue({
      siteUrl: SITE,
      sections: Object.values(CORE_SECTIONS) as unknown as SectionDefinition[],
    });
  });

  it('are listed by name, and say what shows one before it is deleted', async () => {
    renderScreen(<CmsSharedSectionsPage />);
    const row = (await screen.findByRole('rowheader', { name: /دعوة للتواصل/ })).closest('tr')!;
    expect(within(row).getByText('دعوة ختامية')).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: 'حذف دعوة للتواصل' }));
    const dialog = screen.getByRole('dialog');
    expect(await within(dialog).findByRole('link', { name: /الرئيسية/ })).toHaveAttribute(
      'href',
      '/cms/pages/p1',
    );
  });

  it('start with a kind, then are filled on the site itself', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.sharedSections.create).mockResolvedValue(saved);
    renderScreen(<CmsSharedSectionPage />, { path: PATHS });
    await userEvent.click(await screen.findByRole('button', { name: /^دعوة ختامية/ }));
    await userEvent.type(screen.getByLabelText('اسم القسم'), 'دعوة');
    const frame = screen.getByTitle<HTMLIFrameElement>('الصفحة كما تظهر في الموقع');
    const say = (studio: unknown) =>
      act(() => {
        window.dispatchEvent(
          new MessageEvent('message', {
            ...{ data: { studio }, origin: SITE, source: frame.contentWindow },
          }),
        );
      });
    say({ kind: 'edit', path: '0.data.title', text: 'كلّمنا' });
    expect(within(tools()).getByLabelText('العنوان')).toHaveValue('كلّمنا');
    // When it shows, and what a part among others is asked, are each page's.
    expect(within(tools()).queryByText('الظهور')).toBeNull();
    expect(within(tools()).queryByRole('button', { name: 'احذف القسم' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'أضف القسم' }));
    await waitFor(() => expect(api.cms.sharedSections.create).toHaveBeenCalled());
    expect(vi.mocked(api.cms.sharedSections.create).mock.lastCall![0]).toMatchObject({
      ...{ name: 'دعوة', locale: 'ar', block: { section: 'action', data: { title: 'كلّمنا' } } },
    });
  });

  it('are saved over the version opened, and opened again when someone was first', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.sharedSections.update).mockRejectedValue(
      HttpError.fromBody(409, {
        ...{ statusCode: 409, error: 'Conflict', message: 'x', path: '/', requestId: 'r' },
        timestamp: '2026-12-16T09:00:00.000Z',
        errors: [{ code: 'CMS_EDIT_CONFLICT', message: 'x', meta: { version: 3 } }],
      }),
    );
    renderScreen(<CmsSharedSectionPage />, { path: PATHS, at: '/cms/shared-sections/s1' });
    await userEvent.type(await screen.findByLabelText('العنوان'), '!');
    expect(within(tools()).getByRole('link', { name: /الرئيسية/ })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'احفظ في الموقع' }));
    await waitFor(() =>
      expect(api.cms.sharedSections.update).toHaveBeenCalledWith('s1', {
        ...{ name: 'دعوة للتواصل', version: 2 },
        block: { ...saved.block, data: { ...saved.block.data, title: 'نحن بانتظارك!' } },
      }),
    );
    vi.mocked(api.cms.sharedSections.get).mockResolvedValue({
      ...{ ...saved, version: 3 },
      block: { ...saved.block, data: { ...saved.block.data, title: 'كلّمنا اليوم' } },
    });
    await userEvent.click(await screen.findByRole('button', { name: 'افتحها من جديد' }));
    await waitFor(() => expect(screen.getByLabelText('العنوان')).toHaveValue('كلّمنا اليوم'));
  });
});
