import { CORE_SECTIONS, newSection, sectionItems } from '@rawasi/cms';
import { HttpError } from '@rawasi/http';
import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { CmsPage, SectionBlock, SectionDefinition } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsPageEditorPage } from '../CmsEntriesPages';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: {
      pages: {
        get: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        publish: vi.fn(),
        revisions: vi.fn(),
        lookup: vi.fn(),
      },
      media: { list: vi.fn(), upload: vi.fn() },
      sections: vi.fn(),
    },
    site: { details: vi.fn() },
  },
}));

const SITE = 'https://acme.sa';
const numbers: SectionBlock = {
  ...newSection(CORE_SECTIONS.numbers),
  data: {
    title: 'أرقامنا',
    accent: '',
    items: [
      { value: '3', label: 'فروع' },
      { value: '12', label: 'سنة' },
    ],
  },
};
const questions: SectionBlock = {
  ...newSection(CORE_SECTIONS.questions),
  data: { title: 'أسئلتكم', accent: '', items: [{ question: 'متى؟', answer: 'الآن' }] },
};
const saved = (over: Partial<CmsPage> = {}): CmsPage => ({
  id: 'p1',
  locale: 'ar',
  slug: 'home',
  title: 'الرئيسية',
  summary: null,
  blocks: [numbers, questions],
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
  url: `${SITE}/home`,
  updatedBy: null,
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
  ...over,
});

const open = async (over?: Partial<CmsPage>) => {
  const { api } = await import('@/api/client');
  vi.mocked(api.cms.pages.get).mockResolvedValue(saved(over));
  renderScreen(<CmsPageEditorPage />, { path: '/cms/pages/:id', at: '/cms/pages/p1' });
  await screen.findByRole('navigation', { name: 'أقسام الصفحة' });
  return api;
};
const parts = () => screen.getByRole('navigation', { name: 'أقسام الصفحة' });
const settings = () => screen.getByRole('complementary', { name: 'الإعدادات' });
const names = () =>
  within(parts())
    .getAllByRole('listitem')
    .map((li) => li.textContent);

/** Speaks as the site in the frame, and hears what it is told. */
function site() {
  const frame = screen.getByTitle<HTMLIFrameElement>('الصفحة كما تظهر في الموقع');
  const heard = vi.spyOn(frame.contentWindow!, 'postMessage').mockImplementation(() => undefined);
  const say = (studio: unknown, origin = SITE) =>
    act(() => {
      window.dispatchEvent(
        new MessageEvent('message', { data: { studio }, origin, source: frame.contentWindow }),
      );
    });
  return { frame, heard, say };
}

describe('the page builder', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    for (const f of Object.values(api.cms.pages)) vi.mocked(f).mockReset();
    vi.mocked(api.cms.sections).mockResolvedValue({
      siteUrl: SITE,
      sections: Object.values(CORE_SECTIONS) as unknown as SectionDefinition[],
    });
    vi.mocked(api.site.details).mockRejectedValue(new Error('offline'));
  });

  it('shows each change on the site in the frame, and takes what is typed there', async () => {
    await open();
    const { frame, heard, say } = site();
    expect(frame.src).toBe(`${SITE}/studio`);
    say({ kind: 'ready' });
    expect(heard).toHaveBeenCalledWith(
      { studio: expect.objectContaining({ kind: 'draft' }) as unknown },
      SITE,
    );
    say({ kind: 'select', index: 0 });
    say({ kind: 'edit', path: '0.data.items.1.label', text: 'سنة خبرة' });
    expect(within(settings()).getByRole('button', { name: 'سنة خبرة' })).toBeInTheDocument();
    // Nobody else is listened to.
    say({ kind: 'edit', path: '0.data.title', text: 'مزيف' }, 'https://evil.example');
    expect(within(settings()).getByLabelText(/^العنوان/)).toHaveValue('أرقامنا');
    await userEvent.click(screen.getByRole('button', { name: 'تراجع' }));
    expect(within(settings()).queryByRole('button', { name: 'سنة خبرة' })).not.toBeInTheDocument();
  });

  it('adds a section after the chosen one, copies it, hides it and removes it', async () => {
    const api = await open();
    vi.mocked(api.cms.pages.update).mockResolvedValue(saved({ version: 4 }));
    await userEvent.click(within(parts()).getByRole('button', { name: /^أرقام/ }));
    await userEvent.click(within(parts()).getByRole('radio', { name: 'أضف قسمًا' }));
    await userEvent.click(screen.getByRole('button', { name: 'أضف دعوة ختامية' }));
    expect(names()).toEqual(['أرقامأرقامنا', 'دعوة ختامية', 'أسئلة شائعةأسئلتكم']);
    fireEvent.change(within(settings()).getByLabelText('العنوان'), {
      target: { value: 'ابدأ اليوم' },
    });
    await userEvent.click(within(settings()).getByRole('button', { name: 'انسخ القسم' }));
    await userEvent.click(within(settings()).getByRole('button', { name: 'أخفِ القسم' }));
    expect(names()[2]).toContain('مخفي');
    await userEvent.click(within(parts()).getByRole('button', { name: /^أسئلة/ }));
    await userEvent.click(within(settings()).getByRole('button', { name: 'احذف القسم' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(api.cms.pages.update).toHaveBeenCalled());
    const body = vi.mocked(api.cms.pages.update).mock.calls[0]![1];
    expect(body).toMatchObject({
      version: 3,
      blocks: [
        { section: 'numbers' },
        { section: 'action', data: { title: 'ابدأ اليوم' }, style: { hidden: false } },
        { section: 'action', data: { title: 'ابدأ اليوم' }, style: { hidden: true } },
      ],
    });
  });

  it('opens the part a save was refused for, the reason under its field', async () => {
    const api = await open();
    vi.mocked(api.cms.pages.update).mockRejectedValue(
      new HttpError({
        status: 400,
        code: 'CMS_BLOCK_INVALID',
        message: 'x',
        errors: [
          {
            code: 'CMS_BLOCK_INVALID',
            field: 'blocks.1.data.items.0.question',
            message: 'This text is required',
            meta: { reason: 'BLOCK_TEXT_REQUIRED' },
          },
        ],
      }),
    );
    await userEvent.type(screen.getByLabelText('العنوان'), '!');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(await within(settings()).findByText('اكتب هذا النص.')).toBeInTheDocument();
    expect(within(settings()).getByRole('heading', { name: 'أسئلة شائعة' })).toBeInTheDocument();
  });

  it('saves what is not saved yet before publishing', async () => {
    const api = await open();
    vi.mocked(api.cms.pages.update).mockResolvedValue(saved({ title: 'الرئيسية!', version: 4 }));
    vi.mocked(api.cms.pages.publish).mockResolvedValue(
      saved({ title: 'الرئيسية!', version: 4, status: 'published', state: 'published' }),
    );
    await userEvent.type(screen.getByLabelText('العنوان'), '!');
    await userEvent.click(screen.getByRole('button', { name: 'انشر' }));
    expect(await screen.findByRole('button', { name: 'احفظ في الموقع' })).toBeDisabled();
    expect(api.cms.pages.update).toHaveBeenCalledTimes(1);
    expect(api.cms.pages.publish).toHaveBeenCalledWith('p1', {});
  });

  it('asks before leaving changes behind, and says when the site does not answer', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    await open();
    await userEvent.type(screen.getByLabelText('العنوان'), '!');
    await userEvent.click(screen.getByRole('button', { name: 'رجوع إلى القائمة' }));
    expect(screen.getByRole('button', { name: 'اخرج بدون حفظ' })).toBeInTheDocument();
    act(() => {
      vi.advanceTimersByTime(9000);
    });
    expect(screen.getByText(/لم يفتح الموقع هنا/)).toBeInTheDocument();
    vi.useRealTimers();
  });

  it('gives phones their own words, the rest staying as on a computer', async () => {
    const api = await open();
    vi.mocked(api.cms.pages.update).mockResolvedValue(saved({ version: 4 }));
    await userEvent.click(screen.getByRole('radio', { name: 'على الجوال' }));
    await userEvent.click(within(parts()).getByRole('button', { name: /^أرقام/ }));
    expect(within(settings()).getByText(/تعدّل نسخة الجوال/)).toBeInTheDocument();
    const title = within(settings()).getByLabelText('العنوان');
    expect(title).toHaveAttribute('placeholder', 'أرقامنا');
    await userEvent.type(title, 'أرقام قصيرة');
    await userEvent.click(within(settings()).getByRole('button', { name: /سنة/ }));
    await userEvent.type(within(settings()).getByLabelText('وصفه'), 'عام');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(api.cms.pages.update).toHaveBeenCalled());
    expect(vi.mocked(api.cms.pages.update).mock.calls[0]![1].blocks![0]).toMatchObject({
      data: { title: 'أرقامنا' },
      phone: { title: 'أرقام قصيرة', items: [{}, { label: 'عام' }] },
    });
  });

  it('moves a phone’s own words with their entry when the computer’s list changes', async () => {
    const api = await open({
      blocks: [
        {
          ...numbers,
          data: {
            ...numbers.data,
            items: [...sectionItems(numbers.data), { value: '9', label: 'مدن' }],
          },
          phone: { items: [{}, { label: 'عام' }] },
        },
        questions,
      ],
    });
    vi.mocked(api.cms.pages.update).mockResolvedValue(saved({ version: 4 }));
    await userEvent.click(within(parts()).getByRole('button', { name: /^أرقام/ }));
    await userEvent.click(within(settings()).getByRole('button', { name: 'احذف فروع' }));
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(api.cms.pages.update).toHaveBeenCalled());
    expect(vi.mocked(api.cms.pages.update).mock.calls[0]![1].blocks![0]).toMatchObject({
      data: { items: [{ label: 'سنة' }, { label: 'مدن' }] },
      phone: { items: [{ label: 'عام' }] },
    });
  });

  it('starts an empty page from a ready arrangement', async () => {
    await open({ blocks: [] });
    await userEvent.click(screen.getByRole('button', { name: 'صفحة «من نحن» جاهزة' }));
    expect(names()).toEqual(['نص وصورة', 'أرقام', 'شعارات', 'دعوة ختامية']);
  });
});
