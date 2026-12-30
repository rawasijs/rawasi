import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type {
  Article,
  ArticleDetail,
  ArticlePlan,
  ArticleSource,
  CmsPost,
} from '@starter/api-types';
import type * as Client from '@/api/client';
import { api } from '@/api/client';
import { renderScreen } from '@/test/render';
import { ArticlePage } from './ArticlePage';
import { ArticlesPage } from './ArticlesPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    cms: { pages: { lookup: vi.fn() } },
    articles: {
      list: vi.fn(),
      get: vi.fn(),
      write: vi.fn(),
      rewrite: vi.fn(),
      publish: vi.fn(),
      reject: vi.fn(),
      plan: vi.fn(),
      savePlan: vi.fn(),
      sources: vi.fn(),
      addSource: vi.fn(),
      updateSource: vi.fn(),
      removeSource: vi.fn(),
      readSource: vi.fn(),
    },
  },
}));

const page = <T,>(data: T[]) => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const plan = (over: Partial<ArticlePlan> = {}): ArticlePlan => ({
  mode: 'approve',
  days: [0, 1],
  hour: 9,
  perDay: 1,
  language: 'ar',
  length: 'medium',
  instructions: '',
  never: [],
  tags: [],
  pageIds: ['pg1'],
  pages: [{ id: 'pg1', title: 'خدمة التوصيل', locale: 'ar' }],
  categoryId: null,
  categoryEnId: null,
  authorId: null,
  category: null,
  categoryEn: null,
  author: null,
  blocked: null,
  nextAt: '2026-12-27T06:00:00.000Z',
  mostPerDay: 3,
  ...over,
});
const article: Article = {
  id: 'a1',
  state: 'waiting',
  title: 'اختيار الستائر',
  origin: 'link',
  sourceName: 'أخبار المتاجر',
  sourceUrl: 'https://news.example/1',
  planned: true,
  note: null,
  issues: [{ code: 'FIGURES_UNKNOWN', detail: '47,300', locale: 'ar' }],
  problem: null,
  postId: 'p1',
  publishedAt: null,
  askedAt: '2026-12-25T06:00:00.000Z',
};
const detail = (over: Partial<ArticleDetail> = {}): ArticleDetail => ({
  ...article,
  post: {
    id: 'p1',
    locale: 'ar',
    title: article.title,
    summary: 'ملخصها',
    url: 'https://site.example/blog/x',
    cover: null,
    seoTitle: 'عنوان البحث',
    seoDescription: 'وصف البحث',
    blocks: [
      { type: 'heading', level: 2, text: 'البداية' },
      { type: 'paragraph', text: 'اقرأ عن [الستائر](/services/curtains)' },
    ],
  } as unknown as CmsPost,
  translation: null,
  ...over,
});
const source: ArticleSource = {
  id: 's1',
  kind: 'link',
  name: 'أخبار المتاجر',
  url: 'https://news.example/feed',
  topics: [],
  isActive: true,
  lastReadAt: '2026-12-25T06:00:00.000Z',
  ideas: null,
  problem: 'NOT_ANSWERING',
};

describe('ArticlesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    const a = vi.mocked(api.articles);
    a.plan.mockResolvedValue(plan());
    a.savePlan.mockImplementation((body) => Promise.resolve(plan(body)));
    vi.mocked(api.cms.pages.lookup).mockResolvedValue(
      page([{ id: 'pg2', title: 'خدمة الصيانة', locale: 'ar' }]) as never,
    );
    a.list.mockResolvedValue(page([article]));
    a.get.mockResolvedValue(detail());
    a.sources.mockResolvedValue(page([source]));
    for (const act of [a.write, a.rewrite, a.publish, a.reject]) act.mockResolvedValue(article);
    for (const act of [a.addSource, a.updateSource]) act.mockResolvedValue(source);
  });

  const one = (permissions?: string[]) =>
    renderScreen(<ArticlePage />, {
      path: '/cms/articles/:id',
      at: '/cms/articles/a1',
      ...(permissions ? { permissions } : {}),
    });

  it('lists what was written, each leading to its own page', async () => {
    renderScreen(<ArticlesPage />);
    expect(await screen.findByText(/المقالة التالية: /)).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: /اختيار الستائر/ })).toHaveAttribute(
      'href',
      '/cms/articles/a1',
    );
  });

  it('shows one whole with what to check, and publishes it with a press', async () => {
    one();
    expect(await screen.findByText(/أرقام لم نجدها.*47,300/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'الستائر' })).toHaveAttribute(
      'href',
      'https://site.example/services/curtains',
    );
    expect(screen.getByRole('link', { name: 'عدّلها في المحرر' })).toHaveAttribute(
      'href',
      '/cms/posts/p1',
    );
    await userEvent.click(screen.getByRole('button', { name: 'انشر' }));
    expect(api.articles.publish).toHaveBeenCalledWith('a1');
  });

  it('asks for it again with a note', async () => {
    one();
    await userEvent.click(await screen.findByRole('button', { name: 'اكتبها من جديد' }));
    await userEvent.type(screen.getByLabelText(/ماذا تغيّر فيها/), 'اختصرها');
    await userEvent.click(screen.getByRole('button', { name: 'أعد كتابتها' }));
    expect(api.articles.rewrite).toHaveBeenCalledWith('a1', { note: 'اختصرها' });
  });

  it('shows only what the person may do', async () => {
    one(['cms-articles:view']);
    await screen.findByText('ملخصها');
    for (const name of ['انشر', 'ارفض', 'اكتبها من جديد'])
      expect(screen.queryByRole('button', { name })).not.toBeInTheDocument();
  });

  it('says the way to a model when none is chosen, to who may choose it', async () => {
    vi.mocked(api.articles.plan).mockResolvedValue(plan({ blocked: 'off', nextAt: null }));
    const { unmount } = renderScreen(<ArticlesPage />);
    expect(await screen.findByRole('link', { name: 'اختر النموذج' })).toHaveAttribute(
      'href',
      '/ai/model',
    );
    expect(screen.getByRole('button', { name: 'اكتب مقالة الآن' })).toBeDisabled();
    unmount();
    renderScreen(<ArticlesPage />, { permissions: ['cms-articles:view'] });
    await screen.findByText(/لم يُختر نموذج/);
    expect(screen.queryByRole('link', { name: 'اختر النموذج' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'اكتب مقالة الآن' })).not.toBeInTheDocument();
  });

  it('asks for one now, on a topic', async () => {
    renderScreen(<ArticlesPage />);
    const open = await screen.findByRole('button', { name: 'اكتب مقالة الآن' });
    await waitFor(() => expect(open).toBeEnabled());
    await userEvent.click(open);
    await userEvent.type(screen.getByLabelText(/عن ماذا/), 'قياس النافذة');
    await userEvent.click(screen.getByRole('button', { name: 'اكتبها' }));
    expect(api.articles.write).toHaveBeenCalledWith({ topic: 'قياس النافذة' });
  });

  it('says what is wrong with a source, and adds a list of topics', async () => {
    renderScreen(<ArticlesPage />, { path: '/cms/articles', at: '/cms/articles?tab=sources' });
    expect(await screen.findByText(/الموقع لا يستجيب/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('switch', { name: 'تشغيل أخبار المتاجر' }));
    expect(api.articles.updateSource).toHaveBeenCalledWith('s1', { isActive: false });
    await userEvent.click(screen.getByRole('button', { name: 'أضف مصدرًا' }));
    await userEvent.click(screen.getByRole('radio', { name: 'قائمة موضوعات' }));
    await userEvent.type(screen.getByLabelText('الاسم'), 'أفكاري');
    await userEvent.type(
      screen.getByLabelText('الموضوعات'),
      'عنوان المنتج{Enter} {Enter}عنوان المنتج',
    );
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    expect(api.articles.addSource).toHaveBeenCalledWith({
      kind: 'topics',
      name: 'أفكاري',
      topics: ['عنوان المنتج'],
    });
  });

  it('takes ideas from the pages picked, each saved as it is added or taken off', async () => {
    renderScreen(<ArticlesPage />, { path: '/cms/articles', at: '/cms/articles?tab=sources' });
    await userEvent.click(await screen.findByRole('button', { name: /أضف صفحة/ }));
    await userEvent.click(await screen.findByRole('option', { name: /خدمة الصيانة/ }));
    await waitFor(() =>
      expect(vi.mocked(api.articles.savePlan).mock.lastCall![0].pageIds).toEqual(['pg1', 'pg2']),
    );
    await userEvent.click(await screen.findByRole('button', { name: 'لا تأخذ من «خدمة التوصيل»' }));
    await waitFor(() =>
      expect(vi.mocked(api.articles.savePlan).mock.lastCall![0].pageIds).toEqual([]),
    );
  });

  it('saves the plan: who decides, the days, what never to write', async () => {
    renderScreen(<ArticlesPage />, { path: '/cms/articles', at: '/cms/articles?tab=plan' });
    await userEvent.click(await screen.findByRole('radio', { name: /تُنشر وحدها/ }));
    await userEvent.click(screen.getByRole('button', { name: 'الأحد' }));
    await userEvent.click(screen.getByRole('button', { name: 'الثلاثاء' }));
    await userEvent.type(
      screen.getByLabelText('كلمات لا يكتبها أبدًا'),
      'ضمان مدى الحياة{Enter}الأرخص',
    );
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() => expect(api.articles.savePlan).toHaveBeenCalled());
    expect(vi.mocked(api.articles.savePlan).mock.lastCall![0]).toMatchObject({
      mode: 'automatic',
      days: [1, 2],
      never: ['ضمان مدى الحياة', 'الأرخص'],
      pageIds: ['pg1'],
    });
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'احفظ' })).not.toBeInTheDocument(),
    );
  });
});
