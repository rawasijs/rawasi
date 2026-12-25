import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page, Team } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { TeamsPage } from './TeamsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { teams: { list: vi.fn(), remove: vi.fn() } },
}));

const sales: Team = {
  id: 't1',
  name: 'المبيعات',
  description: 'فريق الميدان',
  membersCount: 3,
  leads: [{ membershipId: 'm1', name: 'سارة' }],
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};

describe('TeamsPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.teams.list).mockResolvedValue({
      data: [sales],
      meta: { total: 1, page: 1, limit: 20, totalPages: 1 },
    } satisfies Page<Team>);
  });

  it('lists the teams with how many are in each and who leads', async () => {
    renderScreen(<TeamsPage />);
    const row = (await screen.findByRole('rowheader', { name: /المبيعات/ })).closest('tr')!;
    expect(within(row).getByText('3 أعضاء')).toBeInTheDocument();
    expect(within(row).getByText('سارة')).toBeInTheDocument();
    expect(within(row).getByRole('link', { name: 'المبيعات' })).toHaveAttribute(
      'href',
      '/teams/t1',
    );
    expect(screen.getByRole('link', { name: 'فريق جديد' })).toHaveAttribute('href', '/teams/new');
  });

  it('deletes a team after asking', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.teams.remove).mockResolvedValue(undefined);
    renderScreen(<TeamsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'حذف المبيعات' }));
    expect(await screen.findByText(/يبقى أعضاؤه في المنشأة/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'نعم، احذف' }));
    await waitFor(() => expect(api.teams.remove).toHaveBeenCalledWith('t1'));
  });

  it('shows only what the person may do', async () => {
    renderScreen(<TeamsPage />, { permissions: ['teams:view'] });
    await screen.findByRole('rowheader', { name: /المبيعات/ });
    expect(screen.queryByRole('link', { name: 'فريق جديد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /حذف/ })).not.toBeInTheDocument();
  });
});
