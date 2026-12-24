import { ZATCA_EXEMPTION_REASONS, type ZatcaUntaxedCategory } from '@rawasi/zatca';

/** ZATCA's reasons as people read them in Arabic; one ZATCA adds shows its own words until named. */
const IN_ARABIC: Partial<Record<string, string>> = {
  'VATEX-SA-32': 'تصدير سلع',
  'VATEX-SA-33': 'تصدير خدمات',
  'VATEX-SA-34-1': 'النقل الدولي للسلع',
  'VATEX-SA-34-2': 'النقل الدولي للركاب',
  'VATEX-SA-34-3': 'خدمات مرتبطة بنقل الركاب الدولي',
  'VATEX-SA-34-4': 'توريد وسيلة نقل مؤهلة',
  'VATEX-SA-34-5': 'خدمات مرتبطة بنقل السلع أو الركاب',
  'VATEX-SA-35': 'الأدوية والمعدات الطبية',
  'VATEX-SA-36': 'المعادن المؤهلة',
  'VATEX-SA-EDU': 'التعليم الخاص لمواطن',
  'VATEX-SA-HEA': 'الرعاية الصحية الخاصة لمواطن',
  'VATEX-SA-MLTRY': 'توريد سلع عسكرية مؤهلة',
  'VATEX-SA-29': 'الخدمات المالية',
  'VATEX-SA-29-7': 'التأمين على الحياة',
  'VATEX-SA-30': 'التوريدات العقارية (السكنية)',
  'VATEX-SA-OOS': 'خارج نطاق الضريبة (اكتب السبب)',
};

/** Why a category's lines carry no VAT: ZATCA's codes for it, and what each is called. */
export const exemptionReasons = (category: ZatcaUntaxedCategory) =>
  Object.entries(ZATCA_EXEMPTION_REASONS)
    .filter(([, reason]) => reason.category === category)
    .map(([code, { text }]) => ({ id: code, label: IN_ARABIC[code] ?? text ?? code }));
