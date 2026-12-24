export const VAT_CATEGORIES = ['S', 'Z', 'E', 'O'] as const;
export type VatCategory = (typeof VAT_CATEGORIES)[number];
export const UNTAXED = ['Z', 'E', 'O'] as const;
export type Untaxed = (typeof UNTAXED)[number];
