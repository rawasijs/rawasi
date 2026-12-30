import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AiSettings } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { AiModelPage } from './AiModelPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    ai: {
      settings: vi.fn(),
      models: vi.fn(),
      saveSettings: vi.fn(),
      test: vi.fn(),
    },
  },
}));

const claude: AiSettings = {
  provider: 'anthropic',
  model: 'claude-opus-5-6',
  baseUrl: null,
  keyHint: '0001',
  ...{ priceInput: 0, priceOutput: 0 },
  prices: [{ model: 'claude-opus-5-6', input: 400, output: 2000 }],
  fromServer: false,
};
const GEMINI = 'https://generativelanguage.googleapis.com/v1beta/openai';

describe('AiModelPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.ai.settings).mockResolvedValue(claude);
  });
  const open = () =>
    renderScreen(<AiModelPage />, { permissions: ['ai-settings:view', 'ai-settings:update'] });

  it('shows the model in use and its price, never the key', async () => {
    open();
    expect(await screen.findByRole('radio', { name: /Claude/ })).toBeChecked();
    expect(screen.getByLabelText('المفتاح')).toHaveValue('');
    expect(screen.getByText(/ينتهي بـ 0001/)).toBeInTheDocument();
    expect(screen.getByLabelText('سعر القراءة (Input)')).toHaveValue('4');
  });

  it('moves to another provider: its key, its models, then saved together', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.ai.models).mockResolvedValue({ models: ['gemini-x', 'gemini-y'] });
    vi.mocked(api.ai.saveSettings).mockResolvedValue({
      ...claude,
      provider: 'openai',
      baseUrl: GEMINI,
      model: 'gemini-y',
      keyHint: '4321',
    });
    open();
    await userEvent.click(await screen.findByRole('radio', { name: /Gemini/ }));
    // The key kept is Claude's: this one needs its own.
    expect(screen.queryByText(/ينتهي بـ/)).not.toBeInTheDocument();
    const list = screen.getByRole('button', { name: 'اعرض النماذج المتاحة' });
    expect(list).toBeDisabled();
    await userEvent.type(screen.getByLabelText('المفتاح'), 'test-key-4321');
    await userEvent.click(list);
    await userEvent.selectOptions(await screen.findByRole('combobox'), 'gemini-y');
    // Its price is not known here: typed, or left to be counted dear.
    expect(screen.getByLabelText('سعر القراءة (Input)')).toHaveValue('');
    await userEvent.type(screen.getByLabelText('سعر القراءة (Input)'), '0.5');
    await userEvent.type(screen.getByLabelText('سعر الكتابة (Output)'), '٣');
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }));
    await waitFor(() =>
      expect(api.ai.saveSettings).toHaveBeenCalledWith({
        provider: 'openai',
        baseUrl: GEMINI,
        model: 'gemini-y',
        apiKey: 'test-key-4321',
        priceInput: 50,
        priceOutput: 300,
      }),
    );
    expect(await screen.findByText(/ينتهي بـ 4321/)).toBeInTheDocument();
  });
});
