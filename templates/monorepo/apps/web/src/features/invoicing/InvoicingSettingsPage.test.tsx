import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { InvoicingSeller, ZatcaState } from '@starter/api-types';
import type * as Client from '@/api/client';
import { renderScreen } from '@/test/render';
import { InvoicingSettingsPage } from './InvoicingSettingsPage';

vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: {
    invoicing: {
      seller: vi.fn(),
      updateSeller: vi.fn(),
      zatca: vi.fn(),
      configureZatca: vi.fn(),
      connectZatca: vi.fn(),
      renewZatca: vi.fn(),
      testZatca: vi.fn(),
    },
  },
}));

const blank: InvoicingSeller = {
  legalName: '',
  nameEn: null,
  vatNumber: '',
  crNumber: '',
  street: '',
  buildingNumber: '',
  additionalNumber: '',
  district: '',
  city: '',
  postalCode: '',
  gaps: ['vatNumber', 'address'],
};
const state: ZatcaState = {
  environment: 'sandbox',
  unit: { organizationUnit: '', commonName: '', serial: '', location: '', industry: '' },
  connected: false,
  connectedAt: null,
  certificateNotAfter: null,
  certificateDaysLeft: null,
  live: false,
  sellerGaps: [],
  runs: [],
  allowedEnvironments: ['sandbox'],
  lastConnect: null,
};

describe('InvoicingSettingsPage', () => {
  beforeEach(async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.seller).mockResolvedValue(blank);
    vi.mocked(api.invoicing.zatca).mockResolvedValue(state);
  });

  it('says what the seller’s details miss, and saves them', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.updateSeller).mockResolvedValue({ ...blank, gaps: [] });
    renderScreen(<InvoicingSettingsPage />);
    expect(await screen.findByText(/الرقم الضريبي، العنوان الوطني/)).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('الاسم النظامي'), 'شركة رواسي');
    await userEvent.click(screen.getAllByRole('button', { name: 'احفظ' })[0]!);
    await waitFor(() =>
      expect(api.invoicing.updateSeller).toHaveBeenCalledWith(
        expect.objectContaining({ legalName: 'شركة رواسي' }),
      ),
    );
  });

  it('connects the unit with the OTP; production stays closed until tested', async () => {
    const { api } = await import('@/api/client');
    vi.mocked(api.invoicing.connectZatca).mockResolvedValue({ ...state, connected: true });
    renderScreen(<InvoicingSettingsPage />);
    expect(await screen.findByRole('option', { name: 'الإنتاج' })).toBeDisabled();
    await userEvent.type(screen.getByLabelText('رمز التحقق (OTP) من بوابة فاتورة'), '123345');
    await userEvent.click(screen.getByRole('button', { name: 'اربط' }));
    await waitFor(() => expect(api.invoicing.connectZatca).toHaveBeenCalledWith('123345'));
    expect(await screen.findByText('مربوطة في بيئة المطوّرين')).toBeInTheDocument();
  });
});
