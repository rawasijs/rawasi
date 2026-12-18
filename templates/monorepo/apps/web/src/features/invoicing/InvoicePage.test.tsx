import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TaxInvoice, InvoicingSeller } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { InvoicePage } from './InvoicePage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    invoicing: {
      get: vi.fn(),
      seller: vi.fn(),
      issue: vi.fn(),
      remove: vi.fn(),
      resend: vi.fn(),
      xml: vi.fn(),
      creditNote: vi.fn(),
      pdf: vi.fn(),
      send: vi.fn(),
    },
  },
}));

const seller: InvoicingSeller = {
  legalName: 'شركة رواسي',
  nameEn: null,
  vatNumber: '300000000000003',
  crNumber: '1010010000',
  street: 'King Fahd',
  buildingNumber: '1234',
  additionalNumber: '5678',
  district: 'Olaya',
  city: 'Riyadh',
  postalCode: '12345',
  gaps: [],
};
const draft: TaxInvoice = {
  id: 'i1',
  kind: 'invoice',
  status: 'draft',
  number: null,
  type: 'simplified',
  buyer: { name: 'أحمد' },
  lines: [
    { name: 'كتاب', quantity: 2, unitPrice: 5_000, vatCategory: 'S', vatRate: 15, net: 10_000 },
  ],
  exemptions: null,
  paymentMeans: '10',
  notes: null,
  net: 10_000,
  vatTotal: 1_500,
  grandTotal: 11_500,
  issuedAt: null,
  corrects: null,
  correctionReason: null,
  creditNotes: [],
  creditable: 0,
  qr: null,
  zatca: { status: 'off', counter: null, errors: [], warnings: [], sentAt: null },
  createdAt: '2027-01-01T08:00:00Z',
  updatedAt: '2027-01-01T08:00:00Z',
};
const issued: TaxInvoice = {
  ...draft,
  status: 'issued',
  number: 'INV-2027-000001',
  issuedAt: '2027-01-01T09:00:00Z',
  creditable: 11_500,
  qr: 'AQ==',
  zatca: { ...draft.zatca, status: 'rejected', errors: [{ code: 'BR-KSA-37', message: 'bad' }] },
};

describe('InvoicePage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.seller).mockResolvedValue(seller);
  });

  it('issues a draft once asked to confirm', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.get).mockResolvedValue(draft);
    vi.mocked(api.invoicing.issue).mockResolvedValue(issued);
    renderScreen(<InvoicePage />, { path: '/invoicing/:id', at: '/invoicing/i1' });
    expect(await screen.findByText(/^115/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'أصدر الفاتورة' }));
    const buttons = await screen.findAllByRole('button', { name: 'أصدر الفاتورة' });
    await userEvent.click(buttons.at(-1)!);
    await waitFor(() => expect(api.invoicing.issue).toHaveBeenCalledWith('i1'));
  });

  it('shows ZATCA’s refusal and issues a credit note with its reason', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.get).mockResolvedValue(issued);
    vi.mocked(api.invoicing.creditNote).mockResolvedValue({ ...issued, id: 'c1' });
    renderScreen(<InvoicePage />, { path: '/invoicing/:id', at: '/invoicing/i1' });
    expect(await screen.findByText('BR-KSA-37')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'أصدر الفاتورة' })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'إشعار دائن' }));
    await userEvent.type(screen.getByLabelText('السبب'), 'مرتجع');
    await userEvent.click(screen.getByRole('button', { name: 'أصدر الإشعار' }));
    await waitFor(() =>
      expect(api.invoicing.creditNote).toHaveBeenCalledWith('i1', { reason: 'مرتجع' }),
    );
  });
  it('emails an issued invoice to the address typed (the buyer’s by default)', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.get).mockResolvedValue({
      ...issued,
      buyer: { name: 'أحمد', email: 'ahmad@example.com' },
    });
    vi.mocked(api.invoicing.send).mockResolvedValue({ email: 'accounts@example.com' });
    renderScreen(<InvoicePage />, { path: '/invoicing/:id', at: '/invoicing/i1' });
    await userEvent.click(await screen.findByRole('button', { name: 'أرسل بالبريد' }));
    const email = screen.getByLabelText('البريد الإلكتروني');
    expect(email).toHaveValue('ahmad@example.com');
    await userEvent.clear(email);
    await userEvent.type(email, 'accounts@example.com');
    await userEvent.click(screen.getByRole('button', { name: 'أرسل' }));
    await waitFor(() =>
      expect(api.invoicing.send).toHaveBeenCalledWith('i1', 'accounts@example.com'),
    );
    expect(await screen.findByText('ستصل إلى accounts@example.com بعد قليل.')).toBeInTheDocument();
  });
});
