import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member, Page, Team, TeamMember } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { TeamPage } from './TeamPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    teams: {
      get: vi.fn(),
      create: vi.fn(),
      members: vi.fn(),
      addMember: vi.fn(),
      updateMember: vi.fn(),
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
  membersCount: 1,
  leads: [{ membershipId: 'm1', name: 'سارة' }],
  createdAt: '2026-12-01T09:00:00Z',
  updatedAt: '2026-12-01T09:00:00Z',
};
const sara: TeamMember = {
  membershipId: 'm1',
  userId: 'u1',
  name: 'سارة',
  email: 'sara@example.com',
  isLead: true,
  addedAt: '2026-12-01T09:00:00Z',
};
const nawaf: Member = {
  id: 'm2',
  userId: 'u2',
  name: 'نواف',
  email: 'nawaf@example.com',
  mobile: null,
  isActive: true,
  role: { id: 'r', name: 'العضو', isOwner: false },
  ownPermissions: 0,
  teams: [],
  joinedAt: '2026-12-01T09:00:00Z',
};
const PATHS = ['/teams/new', '/teams/:id'];
const people = () => screen.findByRole('region', { name: 'الأعضاء' });

describe('TeamPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.teams.get).mockResolvedValue(sales);
    vi.mocked(api.teams.members).mockResolvedValue(page([sara]));
  });

  it('makes a team, then opens it to add its people', async () => {
    const { api } = await import('@/api/client');
    const support = { ...sales, id: 't2', name: 'الدعم', membersCount: 0, leads: [] };
    vi.mocked(api.teams.create).mockResolvedValue(support);
    vi.mocked(api.teams.get).mockResolvedValue(support);
    vi.mocked(api.teams.members).mockResolvedValue(page<TeamMember>([]));
    renderScreen(<TeamPage />, { path: PATHS });
    expect(screen.queryByRole('region', { name: 'الأعضاء' })).not.toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('اسم الفريق'), 'الدعم');
    await userEvent.click(screen.getByRole('button', { name: 'أنشئ الفريق' }));
    await waitFor(() =>
      expect(api.teams.create).toHaveBeenCalledWith({ name: 'الدعم', description: '' }),
    );
    expect(await screen.findByRole('heading', { level: 1, name: 'الدعم' })).toBeInTheDocument();
    expect(await within(await people()).findByText(/لا أحد في هذا الفريق/)).toBeInTheDocument();
  });

  it('adds one of the organization’s members, and makes a lead a member again', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.members.list).mockResolvedValue(page([nawaf]));
    vi.mocked(api.teams.addMember).mockResolvedValue({
      ...sara,
      membershipId: 'm2',
      name: 'نواف',
    });
    vi.mocked(api.teams.updateMember).mockResolvedValue({ ...sara, isLead: false });
    renderScreen(<TeamPage />, { path: PATHS, at: '/teams/t1' });
    const card = await people();
    expect(await within(card).findByText('قائد')).toBeInTheDocument();

    await userEvent.click(within(card).getByRole('button', { name: /^أضف عضوًا اختر/ }));
    await userEvent.click(await within(card).findByRole('option', { name: /نواف/ }));
    await userEvent.click(within(card).getByRole('button', { name: 'أضف عضوًا' }));
    await waitFor(() =>
      expect(api.teams.addMember).toHaveBeenCalledWith('t1', { membershipId: 'm2', isLead: false }),
    );

    await userEvent.click(within(card).getByRole('button', { name: 'أعد سارة عضوًا' }));
    await waitFor(() =>
      expect(api.teams.updateMember).toHaveBeenCalledWith('t1', 'm1', { isLead: false }),
    );
  });

  it('shows someone who may only look the same page, with nothing to change', async () => {
    renderScreen(<TeamPage />, { path: PATHS, at: '/teams/t1', permissions: ['teams:view'] });
    expect(await within(await people()).findByText('قائد')).toBeInTheDocument();
    expect(screen.getByLabelText('اسم الفريق')).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'أضف عضوًا' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'حذف' })).not.toBeInTheDocument();
  });
});
