import type { TaxInvoice, TaxInvoiceSummary } from '@starter/api-types';
import type { Tone } from '@starter/shared';

type ZatcaStatus = TaxInvoiceSummary['zatcaStatus'];

export const zatcaTone: Record<ZatcaStatus, Tone> = {
  off: 'plain',
  pending: 'amber',
  cleared: 'brand',
  reported: 'brand',
  rejected: 'danger',
};

export const statusTone = (status: TaxInvoice['status']): Tone =>
  status === 'issued' ? 'brand' : 'stone';

export const VAT_CATEGORIES = ['S', 'Z', 'E', 'O'] as const;
export type VatCategory = (typeof VAT_CATEGORIES)[number];
export const UNTAXED = ['Z', 'E', 'O'] as const;
export type Untaxed = (typeof UNTAXED)[number];

/**
 * ZATCA's reasons for an untaxed line, by category (the API checks them again). `VATEX-SA-OOS`
 * takes its reason as text.
 */
export const EXEMPTION_CODES: Record<Untaxed, { code: string; label: string }[]> = {
  Z: [
    { code: 'VATEX-SA-32', label: 'تصدير سلع' },
    { code: 'VATEX-SA-33', label: 'تصدير خدمات' },
    { code: 'VATEX-SA-34-1', label: 'النقل الدولي للسلع' },
    { code: 'VATEX-SA-34-2', label: 'النقل الدولي للركاب' },
    { code: 'VATEX-SA-34-3', label: 'خدمات مرتبطة بنقل الركاب الدولي' },
    { code: 'VATEX-SA-34-4', label: 'توريد وسيلة نقل مؤهلة' },
    { code: 'VATEX-SA-34-5', label: 'خدمات مرتبطة بنقل السلع أو الركاب' },
    { code: 'VATEX-SA-35', label: 'الأدوية والمعدات الطبية' },
    { code: 'VATEX-SA-36', label: 'المعادن المؤهلة' },
    { code: 'VATEX-SA-EDU', label: 'التعليم الخاص لمواطن' },
    { code: 'VATEX-SA-HEA', label: 'الرعاية الصحية الخاصة لمواطن' },
    { code: 'VATEX-SA-MLTRY', label: 'توريد سلع عسكرية مؤهلة' },
  ],
  E: [
    { code: 'VATEX-SA-29', label: 'الخدمات المالية' },
    { code: 'VATEX-SA-29-7', label: 'التأمين على الحياة' },
    { code: 'VATEX-SA-30', label: 'التوريدات العقارية (السكنية)' },
  ],
  O: [{ code: 'VATEX-SA-OOS', label: 'خارج نطاق الضريبة (اكتب السبب)' }],
};
