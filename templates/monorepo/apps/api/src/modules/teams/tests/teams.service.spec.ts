import { beforeEach, describe, expect, it, vi } from 'vitest';
import { trashStub, TX } from '../../trash/tests/trash.stub';
import type { ITeamsRepository, TeamView } from '../interfaces/teams.repository.interface';
import { TeamsService } from '../teams.service';

const NOW = new Date(0);
const team = (over: Partial<TeamView> = {}): TeamView => ({
  id: 't1',
  name: 'Riyadh branch',
  description: null,
  membersCount: 0,
  leads: [],
  createdAt: NOW,
  updatedAt: NOW,
  ...over,
});
const teamMember = {
  membershipId: 'm1',
  userId: 'reem',
  name: 'Reem',
  email: 'reem@example.com',
  isLead: false,
  addedAt: NOW,
};

describe('TeamsService', () => {
  let repo: { [K in keyof ITeamsRepository]: ReturnType<typeof vi.fn> };
  let service: TeamsService;

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [team()], total: 1 }),
      lookup: vi.fn().mockResolvedValue({ rows: [], total: 0 }),
      findById: vi.fn().mockResolvedValue(team()),
      findByName: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({ id: 't1' }),
      update: vi.fn(),
      delete: vi.fn(),
      members: vi.fn().mockResolvedValue({ rows: [teamMember], total: 1 }),
      isMember: vi.fn().mockResolvedValue(true),
      findMember: vi.fn().mockResolvedValue(null),
      addMember: vi.fn(),
      setLead: vi.fn(),
      removeMember: vi.fn(),
    };
    service = new TeamsService(repo as unknown as ITeamsRepository, trashStub());
  });

  it('creates, renames and deletes inside the organization, one name each', async () => {
    await service.create('o1', { name: 'Riyadh branch' });
    expect(repo.create).toHaveBeenCalledWith('o1', { name: 'Riyadh branch', description: null });
    repo.findByName.mockResolvedValueOnce({ id: 'other' });
    await expect(service.update('o1', 't1', { name: 'Jeddah branch' })).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'TEAM_NAME_TAKEN' }] },
    });
    await service.update('o1', 't1', { description: 'Sales' });
    expect(repo.update).toHaveBeenCalledWith('o1', 't1', { description: 'Sales' });
    await service.remove('o1', 't1');
    expect(repo.delete).toHaveBeenCalledWith('o1', 't1', TX);
    repo.findById.mockResolvedValueOnce(null);
    await expect(service.get('o1', 'elsewhere')).rejects.toMatchObject({ status: 404 });
  });

  it('pages a team’s members', async () => {
    const page = await service.members('o1', 't1', { page: 1, limit: 20, search: 'ree' });
    expect(repo.members).toHaveBeenCalledWith('t1', { search: 'ree', skip: 0, take: 20 });
    expect(page.data).toEqual([teamMember]);
  });

  it('takes in members of the organization only, once each', async () => {
    repo.findMember
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ ...teamMember, isLead: true });
    expect(await service.addMember('o1', 't1', { membershipId: 'm1', isLead: true })).toMatchObject(
      {
        isLead: true,
      },
    );
    expect(repo.addMember).toHaveBeenCalledWith('t1', 'm1', true);
    repo.isMember.mockResolvedValueOnce(false);
    await expect(service.addMember('o1', 't1', { membershipId: 'm9' })).rejects.toMatchObject({
      status: 400,
    });
    repo.findMember.mockResolvedValueOnce(teamMember);
    await expect(service.addMember('o1', 't1', { membershipId: 'm1' })).rejects.toMatchObject({
      status: 409,
    });
  });

  it('makes a lead, and takes someone out; 404 for someone not in it', async () => {
    repo.findMember.mockResolvedValue(teamMember);
    await service.updateMember('o1', 't1', 'm1', { isLead: true });
    expect(repo.setLead).toHaveBeenCalledWith('t1', 'm1', true);
    await service.removeMember('o1', 't1', 'm1');
    expect(repo.removeMember).toHaveBeenCalledWith('t1', 'm1');
    repo.findMember.mockResolvedValue(null);
    await expect(service.removeMember('o1', 't1', 'm9')).rejects.toMatchObject({ status: 404 });
  });
});
