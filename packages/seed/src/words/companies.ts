import type { Pair } from './names';

/*
 * A company is made of three words that meet by chance, «شركة واحة الندى للمقاولات», so it is
 * nobody's: a real one could only be a coincidence.
 */

export const COMPANY_KINDS: readonly Pair[] = [
  ['شركة', 'Company'],
  ['مؤسسة', 'Establishment'],
];

export const COMPANY_FIRST: readonly Pair[] = [
  ['واحة', 'Wahat'],
  ['وادي', 'Wadi'],
  ['قمة', 'Qimmat'],
  ['نخيل', 'Nakheel'],
  ['غيمة', 'Ghaymat'],
  ['ركن', 'Rukn'],
  ['مدار', 'Madar'],
  ['أفق', 'Ofuq'],
  ['درب', 'Darb'],
  ['بستان', 'Bustan'],
  ['رمال', 'Rimal'],
  ['ضفاف', 'Difaf'],
  ['سواحل', 'Sawahil'],
  ['مرسى', 'Marsa'],
  ['قافلة', 'Qafilat'],
  ['شراع', 'Shiraa'],
  ['ظلال', 'Dhilal'],
  ['نبع', 'Naba'],
  ['جسر', 'Jisr'],
  ['بوابة', 'Bawabat'],
];

export const COMPANY_SECOND: readonly Pair[] = [
  ['الندى', 'Alnada'],
  ['السحاب', 'Alsahab'],
  ['الغيم', 'Alghaym'],
  ['الفجر', 'Alfajr'],
  ['الشروق', 'Alshurooq'],
  ['الشمال', 'Alshamal'],
  ['الجنوب', 'Aljanoub'],
  ['الصحراء', 'Alsahra'],
  ['البحر', 'Albahr'],
  ['النسيم', 'Alnaseem'],
  ['الربيع', 'Alrabie'],
  ['الضياء', 'Aldhiyaa'],
  ['المدى', 'Almada'],
  ['الريحان', 'Alrayhan'],
  ['الخزامى', 'Alkhuzama'],
  ['السنابل', 'Alsanabel'],
  ['الغدير', 'Alghadeer'],
  ['المرجان', 'Almarjan'],
  ['الأصيل', 'Alaseel'],
  ['السدرة', 'Alsidrah'],
];

/** What it does: «المقاولات» in Arabic and in English. */
export const ACTIVITIES: readonly Pair[] = [
  ['المقاولات', 'Contracting'],
  ['التجارة', 'Trading'],
  ['تقنية المعلومات', 'Information Technology'],
  ['الخدمات اللوجستية', 'Logistics'],
  ['التشغيل والصيانة', 'Operations and Maintenance'],
  ['الاستشارات الهندسية', 'Engineering Consulting'],
  ['التسويق', 'Marketing'],
  ['الأغذية', 'Foods'],
  ['التدريب', 'Training'],
  ['الخدمات الطبية', 'Medical Services'],
  ['التطوير العقاري', 'Real Estate Development'],
  ['الضيافة', 'Hospitality'],
  ['الأثاث', 'Furniture'],
  ['مواد البناء', 'Building Materials'],
  ['الطباعة', 'Printing'],
  ['السفر والسياحة', 'Travel and Tourism'],
  ['الأجهزة الكهربائية', 'Electrical Appliances'],
  ['قطع الغيار', 'Spare Parts'],
  ['الخدمات الزراعية', 'Agricultural Services'],
  ['الأمن والسلامة', 'Safety and Security'],
];

/** Every two words a company, a brand or a building can be called by: «واحة الندى». */
export const BRANDS: readonly Pair[] = COMPANY_FIRST.flatMap(([first, firstEn]) =>
  COMPANY_SECOND.map(([second, secondEn]): Pair => [
    `${first} ${second}`,
    `${firstEn} ${secondEn}`,
  ]),
);
