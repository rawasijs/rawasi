import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TaxInvoiceSummary, Page } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { InvoicesPage } from './InvoicesPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { invoicing: { list: vi.fn() } },
}));

const page = <T,>(data: T[]): Page<T> => ({
  data,
  meta: { total: data.length, page: 1, limit: 20, totalPages: 1 },
});
const issued: TaxInvoiceSummary = {
  id: 'i1',
  kind: 'invoice',
  status: 'issued',
  number: 'INV-2027-000001',
  type: 'standard',
  buyerName: 'شركة المثال',
  grandTotal: 73_000,
  issuedAt: '2027-01-01T09:00:00Z',
  zatcaStatus: 'cleared',
  createdAt: '2027-01-01T08:00:00Z',
};

describe('InvoicesPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.list).mockResolvedValue(
      page([
        issued,
        { ...issued, id: 'i2', status: 'draft', number: null, buyerName: null, zatcaStatus: 'off' },
      ]),
    );
  });

  it('shows each invoice with its total, status and what ZATCA made of it', async () => {
    renderScreen(<InvoicesPage />);
    const row = (await screen.findByRole('link', { name: /INV-2027-000001/ })).closest('tr')!;
    expect(within(row).getByText('730')).toBeInTheDocument();
    expect(within(row).getByText('صادرة')).toBeInTheDocument();
    expect(within(row).getByText('معتمدة')).toBeInTheDocument();
    const draft = screen.getByRole('link', { name: /مسودة/ }).closest('tr')!;
    expect(within(draft).getByText('عميل نقدي')).toBeInTheDocument();
  });

  it('asks the API for drafts only, and offers a new invoice by permission', async () => {
    const { api } = await import('@/api/client');
    renderScreen(<InvoicesPage />, { permissions: ['invoicing-invoices:view'] });
    await userEvent.click(await screen.findByRole('button', { name: 'مسودة' }));
    await waitFor(() =>
      expect(api.invoicing.list).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'draft' }),
      ),
    );
    expect(screen.queryByRole('link', { name: 'فاتورة جديدة' })).not.toBeInTheDocument();
  });
});
