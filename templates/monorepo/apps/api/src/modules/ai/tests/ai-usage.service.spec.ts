import { describe, expect, it, vi } from 'vitest';
import type { PrismaService } from '../../../database/prisma.service';
import { costOf, DEAR, halalasOf, KNOWN_PRICES, pricingOf } from '../ai-price';
import { AiUsageService } from '../ai-usage.service';
import type { AiSpent, IAiUsageRepository } from '../interfaces/ai-usage.interface';

const NOW = new Date('2027-01-31T22:00:00Z'); // 1 February in Riyadh
const dollars = (n: number) => n * 1_000_000;
const expected = { inputTokens: 1_000, outputTokens: 100 };

function serviceWith(spent: Record<string, Partial<AiSpent>> = {}) {
  const written = new Map<string, number | null>();
  const repo = {
    limits: vi.fn(() => Promise.resolve(written)),
    ready: vi.fn().mockResolvedValue(undefined),
    lock: vi.fn().mockResolvedValue(undefined),
    saveLimits: vi.fn((l: Record<string, number | null>) => {
      Object.entries(l).forEach(([k, v]) => written.set(k, v));
      return Promise.resolve();
    }),
    spend: vi.fn(),
    byFeature: vi.fn().mockResolvedValue(
      Object.entries(spent).map(([feature, s]) => ({
        feature,
        ...{ requests: 2, inputTokens: 900, outputTokens: 100, costMicros: 0, estimatedMicros: 0 },
        ...s,
      })),
    ),
    byDay: vi.fn().mockResolvedValue([{ day: '2027-01-30', micros: dollars(1) }]),
    held: vi.fn().mockResolvedValue([]),
    hold: vi.fn().mockResolvedValue('h1'),
    release: vi.fn().mockResolvedValue(undefined),
  } satisfies IAiUsageRepository;
  const prisma = {
    $transaction: (run: (tx: unknown) => unknown) => run('tx'),
  } as unknown as PrismaService;
  const audit = { record: vi.fn() };
  const service = new AiUsageService(
    repo,
    prisma,
    () => NOW,
    // rawasi:feature audit
    audit,
    // rawasi:end audit
  );
  return { service, repo, audit };
}

describe('what a call costs', () => {
  it('is worked out at the model’s price, the provider’s cache cheaper', () => {
    const opus = KNOWN_PRICES['claude-opus-5-6']!;
    expect(costOf({ inputTokens: 1_000_000, outputTokens: 100_000 }, opus)).toBe(dollars(6));
    const cached = { inputTokens: 1_000_000, outputTokens: 0, cachedInputTokens: 1_000_000 };
    expect(costOf(cached, opus)).toBe(dollars(0.4));
    expect(halalasOf(dollars(1))).toBe(375);
    expect(halalasOf(1)).toBe(1);
  });

  it('follows a price that rises for a long question', () => {
    const haiku = KNOWN_PRICES['claude-haiku-5-5']!;
    expect(costOf({ inputTokens: 100_000, outputTokens: 0 }, haiku)).toBe(dollars(0.01));
    expect(costOf({ inputTokens: 200_000, outputTokens: 0 }, haiku)).toBe(dollars(0.1));
  });

  it('is a guess at a dear model’s for one nobody gave a price, never nothing', () => {
    expect(pricingOf('claude-haiku-4-5-20251001')).toEqual({
      price: KNOWN_PRICES['claude-haiku-4-5'],
      known: true,
    });
    const own = { input: 5, output: 9 };
    expect(pricingOf('model-x', own)).toEqual({ price: own, known: true });
    // Half a price is none.
    expect(pricingOf('model-x', { input: 0, output: 9 })).toEqual({ price: DEAR, known: false });
  });
});

describe('AiUsageService', () => {
  it('keeps what is guessed apart from what is known', async () => {
    const { service, repo } = serviceWith();
    const usage = { inputTokens: 1_000_000, outputTokens: 0 };
    await service.spend('trial', usage, pricingOf('claude-opus-5-6'));
    await service.spend('trial', usage, pricingOf('model-x'));
    const spends = repo.spend.mock.calls.map(([, , s]) => s as AiSpent);
    expect(spends[0]).toMatchObject({ costMicros: dollars(4), estimatedMicros: 0 });
    expect(spends[1]).toMatchObject({ costMicros: 0, estimatedMicros: dollars(10) });
  });

  it('shows the month in Riyadh by feature and by day, the guess in it and beside it', async () => {
    const { service, repo } = serviceWith({
      trial: { costMicros: dollars(2), estimatedMicros: dollars(1) },
    });
    const got = await service.get();
    expect(repo.byFeature).toHaveBeenCalledWith('2027-02-01', '2027-02-01', undefined);
    expect(got).toMatchObject({ month: '2027-02', total: null, cost: 1125, estimated: 375 });
    expect(got.features).toContainEqual({
      feature: 'trial',
      ...{ limit: null, requests: 2, tokens: 1000, cost: 1125, estimated: 375 },
    });
    expect(got.days).toHaveLength(30);
    expect(got.days.slice(-3).map((d) => d.cost)).toEqual([375, 0, 0]);
  });

  it('is held against whichever limit is nearer: the feature’s, or everything’s', async () => {
    const { service } = serviceWith({
      trial: { costMicros: dollars(1) },
      another: { costMicros: dollars(9) },
    });
    expect(await service.against('trial')).toMatchObject({ limit: null });
    await service.setLimits({ total: 4_000, features: [{ feature: 'trial', limit: 3_000 }] });
    expect(await service.against('trial')).toEqual({ used: 3_750, limit: 4_000 });
    await service.setLimits({ total: null, features: [] });
    // One left out of the change stays as it was.
    expect(await service.against('trial')).toEqual({ used: 375, limit: 3_000 });
  });

  it('keeps what a call may cost aside, and refuses one more when it all fills the limit', async () => {
    const { service, repo } = serviceWith();
    const pricing = pricingOf('claude-opus-5-6');
    // No limit: nothing to keep aside, and nobody waits.
    await (
      await service.hold('trial', expected, pricing)
    )();
    expect(repo.hold).not.toHaveBeenCalled();

    await service.setLimits({ total: 100, features: [] });
    const release = await service.hold('trial', expected, pricing);
    const kept = { feature: 'trial', micros: 6_000, until: new Date('2027-01-31T22:30:00Z') };
    expect(repo.hold).toHaveBeenCalledWith(kept, 'tx');
    expect(repo.lock.mock.invocationCallOrder[0]).toBeLessThan(
      repo.held.mock.invocationCallOrder[0]!,
    );
    await release();
    expect(repo.release).toHaveBeenCalledWith('h1', NOW);

    // What others have not finished yet counts as spent.
    repo.held.mockResolvedValue([{ feature: 'another', micros: dollars(1) }]);
    await expect(service.hold('trial', expected, pricing)).rejects.toMatchObject({
      status: 429,
      response: { errors: [{ code: 'AI_LIMIT_REACHED', meta: { limit: 100 } }] },
    });
  });
  // rawasi:feature audit

  it('records a change of the limits', async () => {
    const { service, audit } = serviceWith();
    await service.setLimits({ total: 500, features: [{ feature: 'trial', limit: 0 }] });
    expect(audit.record).toHaveBeenCalledWith(
      expect.objectContaining({
        entityType: 'ai-usage',
        before: expect.objectContaining({ total: null, trial: null }) as object,
        after: expect.objectContaining({ total: 500, trial: 0 }) as object,
      }),
    );
  });
  // rawasi:end audit
});
