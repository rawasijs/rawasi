import { describe, expect, it, vi } from 'vitest';
import { CmsCalendarService } from '../calendar.service';

const NOW = new Date('2026-12-15T09:00:00Z');

describe('CmsCalendarService', () => {
  const between = vi.fn();
  const service = new CmsCalendarService({ between }, () => NOW);

  it('reads days in Riyadh, the last with them, and says what is still to come', async () => {
    const entry = { kind: 'post', id: 'x', title: 'ت', locale: 'ar' };
    between.mockResolvedValue([
      { ...entry, at: new Date(NOW.getTime() - 1) },
      { ...entry, at: new Date(NOW.getTime() + 1) },
    ]);
    const got = await service.between({ from: '2026-12-01', to: '2026-12-31' }, ['post']);
    expect(between).toHaveBeenCalledWith(
      ...[new Date('2026-11-30T21:00:00Z'), new Date('2026-12-31T21:00:00Z')],
      ...[['post'], 300],
    );
    expect(got.map((e) => e.state)).toEqual(['published', 'scheduled']);
  });

  it('refuses a time too long, or backwards', async () => {
    for (const to of ['2027-03-01', '2026-11-01'])
      await expect(service.between({ from: '2026-12-01', to }, ['post'])).rejects.toMatchObject({
        status: 400,
      });
  });
});
