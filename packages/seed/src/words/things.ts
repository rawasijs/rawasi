import type { Pair } from './names';

/** A colour in Arabic, in English and on a screen. The first ten are cars' too. */
export const COLORS: readonly (readonly [name: string, nameEn: string, hex: string])[] = [
  ['أبيض', 'White', '#ffffff'],
  ['أسود', 'Black', '#000000'],
  ['فضي', 'Silver', '#c0c0c0'],
  ['رمادي', 'Grey', '#808080'],
  ['أزرق', 'Blue', '#1e5bb8'],
  ['كحلي', 'Navy', '#14284b'],
  ['أحمر', 'Red', '#c62828'],
  ['بيج', 'Beige', '#e8dcc0'],
  ['بني', 'Brown', '#795548'],
  ['ذهبي', 'Gold', '#c9a227'],
  ['أخضر', 'Green', '#2e7d32'],
  ['زيتي', 'Olive', '#6b7b3a'],
  ['أصفر', 'Yellow', '#f5c518'],
  ['برتقالي', 'Orange', '#ef6c00'],
  ['عنابي', 'Maroon', '#7b1e2b'],
  ['وردي', 'Pink', '#ec8fb3'],
  ['بنفسجي', 'Purple', '#6a3fa0'],
  ['سماوي', 'Sky blue', '#6ec1e4'],
  ['تركوازي', 'Turquoise', '#1fa8a0'],
];
export const CAR_COLORS = COLORS.slice(0, 10);

/** Behind a white letter: `ArabicFaker.image`. */
export const TILES: readonly string[] = [
  '1e5bb8',
  '2e7d32',
  'c62828',
  '6a3fa0',
  'b45309',
  '0f766e',
  '7b1e2b',
  '334155',
];

/** What a thing is counted or measured in. */
export const UNITS: readonly Pair[] = [
  ['حبة', 'Piece'],
  ['علبة', 'Pack'],
  ['كرتون', 'Carton'],
  ['كيس', 'Bag'],
  ['عبوة', 'Container'],
  ['طقم', 'Set'],
  ['حزمة', 'Bundle'],
  ['درزن', 'Dozen'],
  ['لفة', 'Roll'],
  ['كيلو', 'Kilo'],
  ['جرام', 'Gram'],
  ['طن', 'Tonne'],
  ['لتر', 'Litre'],
  ['متر', 'Metre'],
  ['متر مربع', 'Square metre'],
];

/** A word or two that tells one record from the rest. */
export const TAGS: readonly Pair[] = [
  ['عاجل', 'Urgent'],
  ['جديد', 'New'],
  ['مميز', 'Featured'],
  ['مهم', 'Important'],
  ['متكرر', 'Recurring'],
  ['دائم', 'Permanent'],
  ['حصري', 'Exclusive'],
  ['موسمي', 'Seasonal'],
  ['محدود', 'Limited'],
  ['مؤجل', 'Postponed'],
  ['مخفّض', 'Discounted'],
  ['تجريبي', 'Trial'],
  ['داخلي', 'Internal'],
  ['خارجي', 'External'],
  ['جملة', 'Wholesale'],
  ['تجزئة', 'Retail'],
  ['الأكثر طلبًا', 'Best seller'],
  ['قيد المتابعة', 'Being followed up'],
  ['بانتظار الرد', 'Awaiting a reply'],
  ['يحتاج إلى مراجعة', 'Needs a review'],
];

const PDF = 'pdf';
const SHEET = 'xlsx';

/** A file people attach, and its type. */
export const FILES: readonly (readonly [name: string, type: string])[] = [
  ['عقد الإيجار', PDF],
  ['عرض السعر', PDF],
  ['السجل التجاري', PDF],
  ['شهادة الزكاة', PDF],
  ['فاتورة المورد', PDF],
  ['محضر الاجتماع', PDF],
  ['التقرير الشهري', PDF],
  ['السيرة الذاتية', PDF],
  ['إيصال التحويل', PDF],
  ['أمر الشراء', PDF],
  ['دليل الاستخدام', PDF],
  ['قائمة الأسعار', SHEET],
  ['جدول المواعيد', SHEET],
  ['كشف الحساب', SHEET],
  ['جرد المستودع', SHEET],
  ['خطاب التعريف', 'docx'],
  ['مسودة العقد', 'docx'],
  ['صورة الموقع', 'jpg'],
  ['صورة المنتج', 'jpg'],
  ['واجهة الفرع', 'jpg'],
  ['شعار المنشأة', 'png'],
  ['مخطط الدور الأرضي', 'png'],
];

export const MIME_TYPES: Readonly<Record<string, string>> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  jpg: 'image/jpeg',
  png: 'image/png',
};

/** What a browser says it is, on a phone and on a computer. */
export const USER_AGENTS: readonly string[] = [
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1',
  'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Mobile Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/137.0.0.0 Safari/537.36 Edg/137.0.0.0',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Safari/605.1.15',
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:139.0) Gecko/20100101 Firefox/139.0',
];
