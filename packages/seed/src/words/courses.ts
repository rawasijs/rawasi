/** The kinds of what people are taught, and each in English. */
export const COURSE_KINDS = {
  إدارة: 'Management',
  'مهارات شخصية': 'Personal Skills',
  'محاسبة ومالية': 'Accounting and Finance',
  'تسويق ومبيعات': 'Marketing and Sales',
  تقنية: 'Technology',
  لغات: 'Languages',
  'صحة وسلامة': 'Health and Safety',
} as const;

/** What people are taught, its name in English, its kind, its hours, and what it costs in riyals, each from and to. */
export const COURSES: readonly (readonly [
  name: string,
  nameEn: string,
  category: keyof typeof COURSE_KINDS,
  hours: readonly [from: number, to: number],
  price: readonly [from: number, to: number],
])[] = [
  ['إدارة المشاريع الاحترافية', 'Professional Project Management', 'إدارة', [20, 35], [1500, 4500]],
  ['القيادة وبناء الفرق', 'Leadership and Team Building', 'إدارة', [8, 20], [800, 2500]],
  ['إدارة الوقت والأولويات', 'Time and Priority Management', 'إدارة', [4, 10], [250, 900]],
  ['التخطيط الاستراتيجي', 'Strategic Planning', 'إدارة', [12, 25], [1200, 3500]],
  ['مهارات التواصل الفعال', 'Effective Communication Skills', 'مهارات شخصية', [6, 12], [300, 1000]],
  ['فن الإلقاء والعرض', 'The Art of Public Speaking', 'مهارات شخصية', [6, 15], [350, 1200]],
  [
    'التفاوض وحل النزاعات',
    'Negotiation and Conflict Resolution',
    'مهارات شخصية',
    [6, 15],
    [400, 1400],
  ],
  ['أساسيات المحاسبة', 'Accounting Basics', 'محاسبة ومالية', [15, 30], [700, 2200]],
  ['التحليل المالي', 'Financial Analysis', 'محاسبة ومالية', [15, 30], [1000, 3000]],
  ['ضريبة القيمة المضافة', 'Value Added Tax', 'محاسبة ومالية', [6, 12], [500, 1500]],
  ['التسويق الرقمي', 'Digital Marketing', 'تسويق ومبيعات', [15, 40], [700, 2800]],
  ['كتابة المحتوى', 'Content Writing', 'تسويق ومبيعات', [8, 20], [400, 1400]],
  ['مهارات البيع', 'Sales Skills', 'تسويق ومبيعات', [6, 15], [350, 1200]],
  ['أساسيات البرمجة', 'Programming Basics', 'تقنية', [30, 60], [900, 3500]],
  ['تحليل البيانات', 'Data Analysis', 'تقنية', [25, 50], [1200, 4000]],
  ['مبادئ الأمن السيبراني', 'Cybersecurity Principles', 'تقنية', [20, 40], [1200, 4200]],
  ['التصميم الجرافيكي', 'Graphic Design', 'تقنية', [20, 45], [800, 2800]],
  ['اللغة الإنجليزية للمبتدئين', 'English for Beginners', 'لغات', [40, 80], [900, 3000]],
  ['المحادثة الإنجليزية', 'English Conversation', 'لغات', [20, 40], [700, 2200]],
  ['الإسعافات الأولية', 'First Aid', 'صحة وسلامة', [6, 12], [200, 600]],
  ['السلامة والصحة المهنية', 'Occupational Health and Safety', 'صحة وسلامة', [10, 30], [600, 2000]],
];
