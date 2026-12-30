import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ar } from '@starter/strings';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { CmsWordsPage } from './CmsWordsPage';
import { changesOf, GROUPS, SITE_WORDS } from './list';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { cms: { words: { list: vi.fn(), save: vi.fn() } } },
}));

const save = () => screen.getByRole('button', { name: 'احفظ' });

describe('the site’s own words', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.words.list).mockResolvedValue([
      { key: 'blog.readMore', ar: 'أكمل القراءة', en: null },
    ]);
    vi.mocked(api.cms.words.save).mockReset().mockResolvedValue([]);
  });

  it('writes a word in the place of the site’s, and sends that alone', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsWordsPage />, { path: '/cms/words' });
    await userEvent.click(await screen.findByRole('button', { name: 'المدونة' }));
    expect(screen.getByLabelText('اقرأ المقالة')).toHaveValue('أكمل القراءة');
    const empty = screen.getByLabelText('لا مقالات هنا بعد.');
    expect(empty).toHaveAttribute('placeholder', 'لا مقالات هنا بعد.');
    await userEvent.type(empty, 'قريبًا.');
    await userEvent.click(save());
    await waitFor(() =>
      expect(api.cms.words.save).toHaveBeenCalledWith([{ key: 'blog.empty', ar: 'قريبًا.' }]),
    );
  });

  it('goes back to the site’s own word', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsWordsPage />, { path: '/cms/words' });
    await userEvent.click(await screen.findByRole('button', { name: 'ما غيّرته' }));
    await userEvent.click(
      screen.getByRole('button', { name: 'أعد النص المعتاد لـ«اقرأ المقالة»' }),
    );
    await userEvent.click(save());
    await waitFor(() =>
      expect(api.cms.words.save).toHaveBeenCalledWith([{ key: 'blog.readMore', ar: null }]),
    );
  });

  it('keeps a word’s part, and finds a word by what it says', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<CmsWordsPage />, { path: '/cms/words' });
    await userEvent.type(await screen.findByPlaceholderText('ابحث في كلمات الموقع'), 'بقلم');
    const by = await screen.findByLabelText('بقلم {{name}}');
    await userEvent.type(by, 'كتبه');
    await userEvent.click(save());
    expect(await screen.findByText(/أضف .*\{\{name\}\}.* إلى النص/)).toBeInTheDocument();
    expect(api.cms.words.save).not.toHaveBeenCalled();
  });

  it('is read alone by who may not change it', async () => {
    renderScreen(<CmsWordsPage />, { path: '/cms/words', permissions: ['cms-words:view'] });
    await userEvent.click(await screen.findByRole('button', { name: 'المدونة' }));
    expect(screen.getByLabelText('اقرأ المقالة')).toBeDisabled();
  });

  it('has a name for every part of the site, and no word that has its own place', () => {
    expect(GROUPS.filter((g) => !(g in ar.cms.words.groups))).toEqual([]);
    expect(SITE_WORDS.map((w) => w.key)).toEqual(
      expect.not.arrayContaining(['blog.title', 'closed.title', 'whatsappButton', 'lang']),
    );
  });

  it('sends only what changed', () => {
    const first = { a: { ar: 'س', en: '' }, b: { ar: 'ن', en: 'n' } };
    expect(changesOf(first, { ...first, a: { ar: 'س', en: 'x ' } })).toEqual([
      { key: 'a', en: 'x' },
    ]);
  });
});
