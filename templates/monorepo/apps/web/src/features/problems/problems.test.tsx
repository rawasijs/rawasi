import type { ProblemDetail, ServerHealth } from '@starter/api-types';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { ProblemPage } from './ProblemPage';
import { ProblemsPage } from './ProblemsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    platform: { problems: { list: vi.fn(), get: vi.fn(), resolve: vi.fn(), server: vi.fn() } },
  },
}));

const problem: ProblemDetail = {
  id: 'p1',
  source: 'api',
  place: 'GET /api/v1/invoices/:id',
  name: 'TypeError',
  message: 'Cannot read it',
  count: 3,
  requestId: 'r-1',
  firstAt: '2026-12-30T09:00:00.000Z',
  lastAt: '2026-12-31T09:00:00.000Z',
  resolvedAt: null,
  resolvedBy: null,
  stack: 'at InvoicesService.get (/dist/invoices.js:1:2)',
};
const late: ProblemDetail = {
  ...problem,
  id: 'p2',
  source: 'backup',
  place: 'backup',
  name: 'BACKUP_LATE',
  message: 'BACKUP_LATE',
  requestId: null,
  stack: null,
};
const health: ServerHealth = {
  backups: true,
  backup: {
    lastAt: '2026-12-31T00:01:00.000Z',
    bytes: 3 * 1024 * 1024,
    count: 11,
    restoreTriedAt: '2026-12-28T00:01:00.000Z',
    offsite: false,
    offsiteAt: null,
    error: null,
  },
  disk: { free: 5 * 1024 ** 3, total: 40 * 1024 ** 3, low: false },
};

describe('the problems', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.problems.list).mockResolvedValue({
      data: [problem, late],
      meta: { total: 2, page: 1, limit: 20, totalPages: 1 },
    });
    vi.mocked(api.platform.problems.get).mockResolvedValue(problem);
    vi.mocked(api.platform.problems.server).mockResolvedValue(health);
  });

  it('lists the open ones, the server’s own in plain words, and those resolved when asked', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<ProblemsPage />);
    expect(await screen.findByText('Cannot read it')).toBeInTheDocument();
    expect(screen.getByText('لم تؤخذ نسخة احتياطية منذ أكثر من يوم')).toBeInTheDocument();
    expect(screen.getAllByText('3 مرات')).toHaveLength(2);
    expect(api.platform.problems.list).toHaveBeenCalledWith(
      expect.objectContaining({ state: 'open' }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'حُلّت' }));
    await waitFor(() =>
      expect(api.platform.problems.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ state: 'resolved' }),
      ),
    );
  });

  it('says how the server is doing, and that no copy leaves it', async () => {
    renderScreen(<ProblemsPage />);
    const card = await screen.findByRole('region', { name: 'السيرفر' });
    expect(await within(card).findByText('3 MB')).toBeInTheDocument();
    expect(within(card).getByText(/5 GB.* من .*40 GB/)).toBeInTheDocument();
    expect(within(card).getByText(/ضاعت النسخ معه/)).toBeInTheDocument();
  });

  const open = (id: string) =>
    renderScreen(<ProblemPage />, {
      path: '/platform/problems/:id',
      at: `/platform/problems/${id}`,
    });

  it('shows a developer where it happened, and marks it resolved', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.problems.resolve).mockImplementation(() => {
      const resolved = {
        ...problem,
        resolvedAt: '2026-12-31T10:00:00.000Z',
        resolvedBy: { id: 'u1', name: 'سارة' },
      };
      vi.mocked(api.platform.problems.get).mockResolvedValue(resolved);
      return Promise.resolve(resolved);
    });
    open('p1');
    expect(await screen.findByText(/InvoicesService\.get/)).toBeInTheDocument();
    expect(screen.getByText('GET /api/v1/invoices/:id')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'علّمه محلولًا' }));
    expect(api.platform.problems.resolve).toHaveBeenCalledWith('p1');
    expect(await screen.findByText('سارة')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'علّمه محلولًا' })).not.toBeInTheDocument();
  });

  it('says what to do about the server’s own', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.platform.problems.get).mockResolvedValue(late);
    open('p2');
    expect(await screen.findByText(/pnpm prod:backup/)).toBeInTheDocument();
  });
});
