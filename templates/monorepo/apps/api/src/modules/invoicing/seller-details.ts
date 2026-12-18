import { nationalAddress, sellerGaps, type ZatcaSellerDetails } from '@rawasi/zatca';
import type { InvoicingSellerDto } from './dto/settings.dto';
import type { SellerRow } from './interfaces/invoicing.repository.interface';

const BLANK = {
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
};

/** The seller as ZATCA names it (`address` null while a part is missing). */
export function zatcaSeller(row: SellerRow | null): ZatcaSellerDetails {
  const s = row ?? BLANK;
  return {
    name: s.legalName.trim(),
    vatNumber: s.vatNumber.trim(),
    crNumber: s.crNumber.trim(),
    address: nationalAddress(s),
  };
}

export function sellerDto(row: SellerRow | null): InvoicingSellerDto {
  const { id: _id, updatedAt: _at, ...shown } = row ?? { ...BLANK, id: '', updatedAt: null };
  return { ...shown, gaps: sellerGaps(zatcaSeller(row)) };
}
