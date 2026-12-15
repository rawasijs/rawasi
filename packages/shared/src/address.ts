/** A Saudi national address (العنوان الوطني), as SPL issues it. */
export interface NationalAddress {
  /** 4 digits. */
  buildingNumber: string;
  street: string;
  district: string;
  city: string;
  /** 5 digits. */
  postalCode: string;
  /** 4 digits. */
  additionalNumber?: string;
  /** The short address: 4 letters + 4 digits, e.g. `RRRD2929`. */
  shortAddress?: string;
}

/** Field → problem, or an empty object when the address is valid. */
export function validateNationalAddress(
  a: Partial<NationalAddress>,
): Partial<Record<keyof NationalAddress, string>> {
  const e: Partial<Record<keyof NationalAddress, string>> = {};
  if (!/^\d{4}$/.test(a.buildingNumber ?? '')) e.buildingNumber = 'must be 4 digits';
  if (!/^\d{5}$/.test(a.postalCode ?? '')) e.postalCode = 'must be 5 digits';
  if (a.additionalNumber && !/^\d{4}$/.test(a.additionalNumber))
    e.additionalNumber = 'must be 4 digits';
  if (a.shortAddress && !/^[A-Z]{4}\d{4}$/.test(a.shortAddress.toUpperCase().replace(/\s/g, '')))
    e.shortAddress = 'must be 4 letters and 4 digits';
  for (const f of ['street', 'district', 'city'] as const) if (!a[f]?.trim()) e[f] = 'required';
  return e;
}

/** The lines as printed on an invoice or envelope. */
export function formatNationalAddress(a: NationalAddress): string[] {
  const extra = a.additionalNumber ? ` - ${a.additionalNumber}` : '';
  return [`${a.buildingNumber} ${a.street}`, a.district, `${a.city} ${a.postalCode}${extra}`];
}
