import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member, Page, Team, TeamMember } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { TeamsPage } from './TeamsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    teams: {
      list: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      remove: vi.fn(),
      members: vi.fn(),
      addMember: vi.fn(),
      updateMember: vi.fn(),
      removeMember: vi.fn(),
    },
    members: { list: vi.fn() },
  },
}));

const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const sales: Team = {
  id: 't1',
  name: 'المبيعات',
  description: 'فريق الميدان',
  membersCount: 3,
  leads: [{ membershipId: 'm1', name: 'سارة' }],
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};
const inTeam = (over: Partial<TeamMember> = {}): TeamMember => ({
  membershipId: 'm1',
  userId: 'u1',
  name: 'سارة',
  email: 'sara@example.com',
  isLead: true,
  addedAt: '2026-12-01T09:00:00Z',
  ...over,
});
const nawaf = {
  id: 'm2',
  userId: 'u2',
  name: 'نواف',
  email: 'nawaf@example.com',
  mobile: null,
  isActive: true,
  role: { id: 'r', name: 'العضو', isOwner: false },
  teams: [],
  joinedAt: '2026-12-01T09:00:00Z',
} satisfies Member;

describe('TeamsPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.teams.list).mockResolvedValue(page([sales]));
    vi.mocked(api.teams.members).mockResolvedValue(page([inTeam()]));
  });

  it('lists the teams with how many are in each and who leads', async () => {
    renderScreen(<TeamsPage />);
    const row = (await screen.findByRole('rowheader', { name: /المبيعات/ })).closest('tr')!;
    expect(within(row).getByText('3 أعضاء')).toBeInTheDocument();
    expect(within(row).getByText('سارة')).toBeInTheDocument();
  });

  it('makes a team', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.teams.create).mockResolvedValue({ ...sales, id: 't2', name: 'الدعم' });
    renderScreen(<TeamsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'فريق جديد' }));
    const form = screen.getByRole('complementary', { name: 'فريق جديد' });
    await userEvent.type(within(form).getByLabelText('اسم الفريق'), 'الدعم');
    await userEvent.click(within(form).getByRole('button', { name: 'أنشئ الفريق' }));
    await waitFor(() =>
      expect(api.teams.create).toHaveBeenCalledWith({ name: 'الدعم', description: undefined }),
    );
    expect(await screen.findByText('أُنشئ فريق الدعم.')).toBeInTheDocument();
  });

  it('adds one of the organization’s members, and makes a lead a member again', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.list).mockResolvedValue(page([nawaf]));
    vi.mocked(api.teams.addMember).mockResolvedValue(inTeam({ membershipId: 'm2', name: 'نواف' }));
    vi.mocked(api.teams.updateMember).mockResolvedValue(inTeam({ isLead: false }));
    renderScreen(<TeamsPage />);
    await userEvent.click(await screen.findByRole('button', { name: 'أعضاء المبيعات' }));
    const panel = screen.getByRole('complementary', { name: 'أعضاء المبيعات' });
    expect(await within(panel).findByText('قائد')).toBeInTheDocument();

    await userEvent.click(within(panel).getByRole('button', { name: /^أضف عضوًا اختر/ }));
    await userEvent.click(await within(panel).findByRole('option', { name: /نواف/ }));
    await userEvent.click(within(panel).getByRole('button', { name: 'أضف عضوًا' }));
    await waitFor(() =>
      expect(api.teams.addMember).toHaveBeenCalledWith('t1', { membershipId: 'm2', isLead: false }),
    );

    await userEvent.click(within(panel).getByRole('button', { name: 'أعد سارة عضوًا' }));
    await waitFor(() =>
      expect(api.teams.updateMember).toHaveBeenCalledWith('t1', 'm1', { isLead: false }),
    );
  });

  it('shows only what the person may do', async () => {
    renderScreen(<TeamsPage />, { permissions: ['teams:view'] });
    await screen.findByRole('rowheader', { name: /المبيعات/ });
    expect(screen.queryByRole('button', { name: 'فريق جديد' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /تعديل/ })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أعضاء المبيعات' }));
    expect(await screen.findByText('قائد')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أضف عضوًا' })).not.toBeInTheDocument();
  });
});
