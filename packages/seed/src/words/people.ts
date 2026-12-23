import type { Pair } from './names';

/**
 * What someone is to another, a man and a woman, and each in English. The first five are what a guardian is to a child,
 * a parent before the rest.
 */
export const RELATIONS: readonly (readonly [
  male: string,
  female: string,
  maleEn: string,
  femaleEn: string,
])[] = [
  ['أب', 'أم', 'Father', 'Mother'],
  ['أخ', 'أخت', 'Brother', 'Sister'],
  ['عم', 'عمة', 'Paternal Uncle', 'Paternal Aunt'],
  ['خال', 'خالة', 'Maternal Uncle', 'Maternal Aunt'],
  ['جد', 'جدة', 'Grandfather', 'Grandmother'],
  ['زوج', 'زوجة', 'Husband', 'Wife'],
  ['ابن', 'ابنة', 'Son', 'Daughter'],
  ['صديق', 'صديقة', 'Friend', 'Friend'],
];
export const GUARDIANS = RELATIONS.slice(0, 5);

export const QUALIFICATIONS: readonly Pair[] = [
  ['الثانوية العامة', 'High School'],
  ['دبلوم', 'Diploma'],
  ['دبلوم عالٍ', 'Higher Diploma'],
  ['بكالوريوس', "Bachelor's Degree"],
  ['ماجستير', "Master's Degree"],
  ['دكتوراه', 'Doctorate'],
];

export const MAJORS: readonly Pair[] = [
  ['إدارة الأعمال', 'Business Administration'],
  ['المحاسبة', 'Accounting'],
  ['المالية', 'Finance'],
  ['التسويق', 'Marketing'],
  ['الموارد البشرية', 'Human Resources'],
  ['سلاسل الإمداد', 'Supply Chain Management'],
  ['القانون', 'Law'],
  ['علوم الحاسب', 'Computer Science'],
  ['نظم المعلومات', 'Information Systems'],
  ['هندسة البرمجيات', 'Software Engineering'],
  ['الأمن السيبراني', 'Cybersecurity'],
  ['الهندسة المدنية', 'Civil Engineering'],
  ['الهندسة الكهربائية', 'Electrical Engineering'],
  ['الهندسة الميكانيكية', 'Mechanical Engineering'],
  ['الهندسة الصناعية', 'Industrial Engineering'],
  ['العمارة', 'Architecture'],
  ['الطب والجراحة', 'Medicine and Surgery'],
  ['طب الأسنان', 'Dentistry'],
  ['الصيدلة', 'Pharmacy'],
  ['التمريض', 'Nursing'],
  ['العلاج الطبيعي', 'Physiotherapy'],
  ['اللغة العربية', 'Arabic'],
  ['اللغة الإنجليزية', 'English'],
  ['الترجمة', 'Translation'],
  ['الرياضيات', 'Mathematics'],
  ['الإحصاء', 'Statistics'],
  ['الفيزياء', 'Physics'],
  ['الكيمياء', 'Chemistry'],
  ['الأحياء', 'Biology'],
  ['الإعلام', 'Media'],
  ['التصميم الجرافيكي', 'Graphic Design'],
  ['التربية الخاصة', 'Special Education'],
];

/** What a doctor or a clinic is for. */
export const SPECIALTIES: readonly Pair[] = [
  ['طب الأسرة', 'Family Medicine'],
  ['الباطنية', 'Internal Medicine'],
  ['طب الأطفال', 'Paediatrics'],
  ['النساء والولادة', 'Obstetrics and Gynaecology'],
  ['الجلدية', 'Dermatology'],
  ['طب الأسنان', 'Dentistry'],
  ['تقويم الأسنان', 'Orthodontics'],
  ['العيون', 'Ophthalmology'],
  ['الأنف والأذن والحنجرة', 'Ear, Nose and Throat'],
  ['العظام', 'Orthopaedics'],
  ['القلب', 'Cardiology'],
  ['المسالك البولية', 'Urology'],
  ['المخ والأعصاب', 'Neurology'],
  ['الجراحة العامة', 'General Surgery'],
  ['الطب النفسي', 'Psychiatry'],
  ['الأشعة', 'Radiology'],
  ['التغذية العلاجية', 'Clinical Nutrition'],
  ['العلاج الطبيعي', 'Physiotherapy'],
];
