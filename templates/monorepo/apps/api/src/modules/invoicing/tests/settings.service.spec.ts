import { describe, expect, it, vi } from 'vitest';
import { ZatcaError } from '@rawasi/zatca';
import type { IInvoicingRepository, SellerRow } from '../interfaces/invoicing.repository.interface';
import { sellerOf, DEFAULT_SELLER } from '../seller';
import { InvoicingSettingsService } from '../settings.service';
import type { ZatcaUnits } from '../zatca';

const ROW: SellerRow = {
  id: 's1',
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
  updatedAt: new Date(0),
};

function serviceWith(row: SellerRow | null, unit: Record<string, ReturnType<typeof vi.fn>>) {
  const repo = {
    seller: vi.fn().mockResolvedValue(row),
    saveSeller: vi.fn((_id: string, changes: Partial<SellerRow>) =>
      Promise.resolve({ ...ROW, ...changes }),
    ),
  };
  const units = vi.fn(() => unit);
  const service = new InvoicingSettingsService(
    repo as unknown as IInvoicingRepository,
    units as unknown as ZatcaUnits,
  );
  return { service, repo, units };
}

describe('InvoicingSettingsService', () => {
  it('shows what the seller’s details miss, and saves what is sent, trimmed', async () => {
    const { service, repo } = serviceWith(null, {});
    expect((await service.seller('s1')).gaps).toEqual([
      'legalName',
      'vatNumber',
      'commercialRegistration',
      'address',
    ]);
    const saved = await service.updateSeller('s1', { legalName: ' شركة ', nameEn: ' ' });
    expect(repo.saveSeller).toHaveBeenCalledWith('s1', { legalName: 'شركة', nameEn: null });
    expect(saved.gaps).toEqual([]);
  });

  it('runs the seller’s own unit with its legal details', async () => {
    const state = { environment: 'sandbox', connected: true, lastConnect: undefined };
    const unit = { connect: vi.fn().mockResolvedValue(state) };
    const { service, units } = serviceWith(ROW, unit);
    expect(await service.connectZatca('s1', '123345')).toMatchObject({ lastConnect: null });
    expect(units).toHaveBeenCalledWith('s1');
    expect(unit.connect).toHaveBeenCalledWith('123345', {
      name: 'شركة رواسي',
      vatNumber: '300000000000003',
      crNumber: '1010010000',
      address: expect.objectContaining({ city: 'Riyadh', country: 'SA' }) as unknown,
    });
  });

  it('turns ZATCA’s refusals into the API’s errors', async () => {
    const unit = {
      test: vi.fn().mockRejectedValue(new ZatcaError('ZATCA_NOT_CONNECTED', 'connect first')),
    };
    await expect(serviceWith(ROW, unit).service.testZatca('s1')).rejects.toMatchObject({
      status: 409,
      response: { errors: [{ code: 'ZATCA_NOT_CONNECTED' }] },
    });
  });
});

describe('sellerOf', () => {
  it('is the request’s seller', () => {
    // rawasi:feature organizations
    expect(sellerOf({ organization: { id: 'org-1' } })).toBe('org-1');
    // rawasi:end organizations
    expect(DEFAULT_SELLER).toBe('default');
  });
});
