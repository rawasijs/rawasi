import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ChecklistCard } from './ChecklistCard';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { cms: { checklist: vi.fn() } },
}));

const items = [
  { key: 'logo' as const, left: 1 },
  { key: 'menu' as const, left: 0 },
  { key: 'english' as const, left: 3 },
];

describe('what the site lacks to look finished', () => {
  it('counts what is done, and leads to where each thing left is added', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.checklist).mockResolvedValue({ items });
    renderScreen(<ChecklistCard />);
    expect(await screen.findByText('1 من 3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'أضف شعار الموقع' })).toHaveAttribute(
      'href',
      '/cms/look?tab=logos',
    );
    expect(screen.getByRole('link', { name: '3 صفحات بلا ترجمة إنجليزية' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /القائمة/ })).not.toBeInTheDocument();
  });

  it('is asked at every visit: what was left may just have been done', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.checklist).mockResolvedValue({ items });
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: 30_000 } } });
    const card = (
      <QueryClientProvider client={client}>
        <ChecklistCard />
      </QueryClientProvider>
    );
    const { unmount } = renderScreen(card);
    expect(await screen.findByRole('link', { name: 'أضف شعار الموقع' })).toBeInTheDocument();
    unmount();
    vi.mocked(api.cms.checklist).mockResolvedValue({ items: items.slice(1) });
    renderScreen(card);
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'أضف شعار الموقع' })).not.toBeInTheDocument(),
    );
  });

  it('shows only what the person may do, and goes once nothing is left', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.cms.checklist).mockResolvedValue({ items });
    const { unmount } = renderScreen(<ChecklistCard />, { permissions: ['cms-pages:view'] });
    expect(await screen.findByText('0 من 1')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'أضف شعار الموقع' })).not.toBeInTheDocument();
    unmount();
    vi.mocked(api.cms.checklist).mockClear();
    vi.mocked(api.cms.checklist).mockResolvedValue({ items: [{ key: 'menu', left: 0 }] });
    const { container } = renderScreen(<ChecklistCard />);
    await waitFor(() => expect(api.cms.checklist).toHaveBeenCalled());
    expect(container.querySelector('section')).toBeNull();
  });
});
