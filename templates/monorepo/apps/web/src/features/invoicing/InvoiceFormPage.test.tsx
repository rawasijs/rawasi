import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { InvoiceFormPage } from './InvoiceFormPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    invoicing: { create: vi.fn(), get: vi.fn(), update: vi.fn(), exemptionReasons: vi.fn() },
  },
}));

describe('InvoiceFormPage', () => {
  it('sends the lines in halalas and the reason for an exempt one', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.create).mockResolvedValue({ id: 'i1' } as never);
    vi.mocked(api.invoicing.exemptionReasons).mockResolvedValue({
      data: [{ id: 'VATEX-SA-30', label: 'التوريدات العقارية (السكنية)' }],
      meta: { total: 1, page: 1, limit: 15, totalPages: 1 },
    });
    renderScreen(<InvoiceFormPage />, { path: '/invoicing/new' });
    await userEvent.type(screen.getByLabelText(/^الاسم/), 'شركة المثال');
    await userEvent.type(screen.getByLabelText('الوصف'), 'إيجار سكني');
    await userEvent.clear(screen.getByLabelText('الكمية'));
    await userEvent.type(screen.getByLabelText('الكمية'), '٢');
    await userEvent.type(screen.getByLabelText('سعر الوحدة قبل الضريبة'), '1500.5');
    await userEvent.selectOptions(screen.getByLabelText('الضريبة'), 'E');
    await userEvent.click(await screen.findByRole('button', { name: /^سبب «معفاة»/ }));
    await userEvent.click(await screen.findByRole('option', { name: /العقارية/ }));
    // The reasons of its own category only.
    expect(api.invoicing.exemptionReasons).toHaveBeenCalledWith(
      expect.objectContaining({ category: 'E', page: 1 }),
    );
    await userEvent.click(screen.getByRole('button', { name: 'احفظ المسودة' }));
    await waitFor(() =>
      expect(api.invoicing.create).toHaveBeenCalledWith({
        buyer: { name: 'شركة المثال' },
        lines: [{ name: 'إيجار سكني', quantity: 2, unitPrice: 150_050, vatCategory: 'E' }],
        exemptions: { E: { code: 'VATEX-SA-30' } },
        paymentMeans: '10',
      }),
    );
  });
});
