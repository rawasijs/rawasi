import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { AiUsage } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { AiUsagePage } from './AiUsagePage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { ai: { usage: vi.fn(), saveLimits: vi.fn() } },
}));

const usage: AiUsage = {
  ...{ month: '2027-01', total: 30_000, cost: 7_650, estimated: 0 },
  features: [
    { feature: 'assistant', limit: null, requests: 12, tokens: 40_000, cost: 150, estimated: 0 },
    { feature: 'trial', limit: 7_500, requests: 300, tokens: 900_000, cost: 7_500, estimated: 0 },
  ],
  days: [{ day: '2027-01-15', cost: 7_650 }],
};

describe('what the AI costs', () => {
  it('says what each feature cost and which stopped, and changes the limits together', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.ai.usage).mockResolvedValue(usage);
    vi.mocked(api.ai.saveLimits).mockResolvedValue({ ...usage, total: null });
    renderScreen(<AiUsagePage />);
    expect(await screen.findByText('76.50 من 300 ريال')).toBeInTheDocument();
    expect(screen.getByRole('row', { name: /تجربة النموذج.*توقفت.*300/ })).toBeInTheDocument();
    const total = screen.getByLabelText('الحد العام في الشهر (ريال)');
    const chat = screen.getByLabelText('حد تجربة النموذج في الشهر (ريال)');
    await userEvent.clear(total);
    await userEvent.clear(chat);
    await userEvent.type(chat, 'كثير');
    const save = () => userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await save();
    expect(screen.getByText('اكتب مبلغًا مثل 300 أو اتركه فارغًا.')).toBeInTheDocument();
    expect(api.ai.saveLimits).not.toHaveBeenCalled();
    await userEvent.clear(chat);
    await userEvent.type(chat, '١٥٠');
    await save();
    await waitFor(() =>
      expect(api.ai.saveLimits).toHaveBeenCalledWith({
        total: null,
        features: [
          { feature: 'assistant', limit: null },
          { feature: 'trial', limit: 15_000 },
        ],
      }),
    );
  });
});
