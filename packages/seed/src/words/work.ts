import type { Pair } from './names';

/** A job as a man's, as a woman's and in English, and the department it is in. */
export const JOBS: readonly (readonly [
  male: string,
  female: string,
  en: string,
  department: string,
])[] = [
  ['محاسب', 'محاسبة', 'Accountant', 'المالية'],
  ['مدير مبيعات', 'مديرة مبيعات', 'Sales Manager', 'المبيعات'],
  ['مندوب مبيعات', 'مندوبة مبيعات', 'Sales Representative', 'المبيعات'],
  ['مدير مشاريع', 'مديرة مشاريع', 'Project Manager', 'المشاريع'],
  ['مهندس مدني', 'مهندسة مدنية', 'Civil Engineer', 'المشاريع'],
  ['مهندس معماري', 'مهندسة معمارية', 'Architect', 'المشاريع'],
  ['مطور برمجيات', 'مطورة برمجيات', 'Software Developer', 'تقنية المعلومات'],
  ['مصمم واجهات', 'مصممة واجهات', 'Interface Designer', 'تقنية المعلومات'],
  ['محلل بيانات', 'محللة بيانات', 'Data Analyst', 'تقنية المعلومات'],
  ['أخصائي موارد بشرية', 'أخصائية موارد بشرية', 'Human Resources Specialist', 'الموارد البشرية'],
  ['أخصائي تسويق', 'أخصائية تسويق', 'Marketing Specialist', 'التسويق'],
  ['موظف خدمة عملاء', 'موظفة خدمة عملاء', 'Customer Service Agent', 'خدمة العملاء'],
  ['مسؤول مشتريات', 'مسؤولة مشتريات', 'Procurement Officer', 'المشتريات'],
  ['أمين مستودع', 'أمينة مستودع', 'Storekeeper', 'المستودعات'],
  ['فني صيانة', 'فنية صيانة', 'Maintenance Technician', 'الصيانة'],
  ['مشرف تشغيل', 'مشرفة تشغيل', 'Operations Supervisor', 'التشغيل'],
  ['مراجع حسابات', 'مراجعة حسابات', 'Auditor', 'المراجعة الداخلية'],
  ['مستشار قانوني', 'مستشارة قانونية', 'Legal Advisor', 'الشؤون القانونية'],
  ['منسق إداري', 'منسقة إدارية', 'Administrative Coordinator', 'الإدارة العامة'],
  ['سكرتير تنفيذي', 'سكرتيرة تنفيذية', 'Executive Secretary', 'الإدارة العامة'],
  ['مدير فرع', 'مديرة فرع', 'Branch Manager', 'التشغيل'],
  ['مدرب', 'مدربة', 'Trainer', 'التدريب والتطوير'],
  ['مراقب جودة', 'مراقبة جودة', 'Quality Controller', 'الجودة'],
  ['مترجم', 'مترجمة', 'Translator', 'العلاقات العامة'],
];

export const DEPARTMENTS: readonly Pair[] = [
  ['الإدارة العامة', 'General Management'],
  ['الموارد البشرية', 'Human Resources'],
  ['المالية', 'Finance'],
  ['المبيعات', 'Sales'],
  ['التسويق', 'Marketing'],
  ['خدمة العملاء', 'Customer Service'],
  ['تقنية المعلومات', 'Information Technology'],
  ['المشتريات', 'Procurement'],
  ['المستودعات', 'Warehouses'],
  ['الشؤون القانونية', 'Legal Affairs'],
  ['التشغيل', 'Operations'],
  ['الجودة', 'Quality'],
  ['المشاريع', 'Projects'],
  ['العلاقات العامة', 'Public Relations'],
  ['التدريب والتطوير', 'Training and Development'],
  ['الصيانة', 'Maintenance'],
  ['النقل', 'Transport'],
  ['التخطيط', 'Planning'],
  ['المراجعة الداخلية', 'Internal Audit'],
];

/** Where people in the Kingdom come from most, for a nationality field, but for the Kingdom. */
export const COMMON_COUNTRIES: readonly string[] = [
  'EG',
  'YE',
  'SY',
  'JO',
  'SD',
  'PS',
  'LB',
  'IN',
  'PK',
  'BD',
  'PH',
  'ID',
  'NP',
  'LK',
];

/** A woman's: «سعودية» of «سعودي», «كورية جنوبية» of «كوري جنوبي». */
export const womansNationality = (mans: string) => mans.replace(/ي(?= |$)/g, 'ية');
