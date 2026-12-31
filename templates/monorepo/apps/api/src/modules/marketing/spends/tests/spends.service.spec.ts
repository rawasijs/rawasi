import { beforeEach, describe, expect, it, vi } from 'vitest';
// rawasi:feature audit
import type { IAuditTrail } from '../../../audit/interfaces/audit-trail.interface';
// rawasi:end audit
import { trashStub } from '../../../trash/tests/trash.stub';
import type { MarketingSpendDto } from '../dto/spend.dto';
import type { IMarketingSpendsRepository } from '../interfaces/spends.repository.interface';
import { MarketingSpendsService } from '../spends.service';

const bill = {
  channel: 'snapchat',
  campaign: 'Winter Sale',
  startsOn: '2027-01-01',
  endsOn: '2027-01-31',
  amount: 150_000,
} as const;
const spend = (more: Partial<MarketingSpendDto> = {}): MarketingSpendDto => ({
  id: 's-1',
  ...bill,
  clicks: null,
  impressions: null,
  note: null,
  createdAt: new Date(0),
  updatedAt: new Date(0),
  ...more,
});

describe('MarketingSpendsService', () => {
  let repo: { [K in keyof IMarketingSpendsRepository]: ReturnType<typeof vi.fn> };
  let service: MarketingSpendsService;
  // rawasi:feature audit
  let audit: { record: ReturnType<typeof vi.fn> };
  // rawasi:end audit

  beforeEach(() => {
    repo = {
      findPage: vi.fn().mockResolvedValue({ rows: [spend()], total: 41 }),
      findById: vi.fn().mockResolvedValue(spend()),
      create: vi.fn().mockResolvedValue(spend()),
      update: vi.fn().mockResolvedValue(spend({ amount: 200_000 })),
      delete: vi.fn(),
    };
    // rawasi:feature audit
    audit = { record: vi.fn() };
    // rawasi:end audit
    service = new MarketingSpendsService(
      repo as unknown as IMarketingSpendsRepository,
      // rawasi:feature audit
      audit as unknown as IAuditTrail,
      // rawasi:end audit
      trashStub(),
    );
  });

  it('pages the list', async () => {
    const page = await service.list({ page: 3, limit: 20, channel: 'snapchat', search: 'winter' });
    expect(repo.findPage).toHaveBeenCalledWith({
      channel: 'snapchat',
      search: 'winter',
      skip: 40,
      take: 20,
    });
    expect(page.meta).toEqual({ total: 41, page: 3, limit: 20, totalPages: 3 });
  });

  it('writes a bill down, what was left out as none', async () => {
    await service.create(bill);
    expect(repo.create).toHaveBeenCalledWith({
      ...bill,
      clicks: null,
      impressions: null,
      note: null,
    });
  });

  it('refuses one day moved past the other', async () => {
    await expect(service.update('s-1', { startsOn: '2027-02-01' })).rejects.toMatchObject({
      status: 400,
      response: { errors: [{ field: 'endsOn', meta: { rule: 'notBefore' } }] },
    });
    await expect(service.update('s-1', { endsOn: '2026-12-31' })).rejects.toMatchObject({
      status: 400,
    });
    expect(repo.update).not.toHaveBeenCalled();
    await service.update('s-1', { startsOn: '2027-02-01', endsOn: '2027-02-28' });
    expect(repo.update).toHaveBeenCalled();
  });

  it('changes and deletes only what exists', async () => {
    repo.findById.mockResolvedValue(null);
    for (const call of [service.get('nope'), service.update('nope', {}), service.remove('nope')])
      await expect(call).rejects.toMatchObject({ status: 404 });
    expect(repo.update).not.toHaveBeenCalled();
    expect(repo.delete).not.toHaveBeenCalled();
  });
  // rawasi:feature audit

  it('records who changed what', async () => {
    await service.create(bill);
    await service.update('s-1', { amount: 200_000 });
    await service.remove('s-1');
    expect(audit.record.mock.calls.map(([entry]) => entry as object)).toMatchObject([
      { entityType: 'marketing-spends', entityId: 's-1', action: 'created' },
      { action: 'updated', before: { amount: 150_000 }, after: { amount: 200_000 } },
      { action: 'deleted', before: { amount: 150_000 } },
    ]);
  });
  // rawasi:end audit
});
