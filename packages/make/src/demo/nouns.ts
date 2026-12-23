import type { Names } from '../names';

/**
 * What a row can tell of, and how each is made: once a row, when more than one of its columns tells
 * of it. In the order they are made: an address is in the row's city, a total of its price.
 */
export const THINGS = {
  person: 'faker.person()',
  company: 'faker.company()',
  // Only its name: a project's, a hall's.
  called: 'faker.company()',
  bank: 'faker.bank()',
  country: 'faker.country()',
  region: 'faker.pick(SAUDI_REGIONS)',
  governorate: 'faker.pick(SAUDI_GOVERNORATES)',
  city: 'faker.city()',
  address: 'faker.address()',
  property: 'faker.property()',
  product: 'faker.product()',
  service: 'faker.service()',
  dish: 'faker.dish()',
  course: 'faker.course()',
  price: 'faker.money(50, 3000)',
  vehicle: 'faker.vehicle(today)',
  color: 'faker.color()',
  file: 'faker.file()',
  review: 'faker.review()',
  question: 'faker.question()',
  appointment: 'faker.appointment(now, -20, 30)',
  day: 'faker.date(today, -30, -1)',
  days: 'faker.int(1, 7)',
  from: 'faker.date(today, -20, 30)',
  start: 'faker.date(today, -380, -16)',
  quantity: 'faker.int(1, 20)',
  total: 'faker.money(100, 5000)',
} as const;
export type Thing = keyof typeof THINGS;

/** Each word of a list, with what it stands for. */
const each = <T>(lists: Readonly<Record<string, T>>): ReadonlyMap<string, T> =>
  new Map(
    Object.entries(lists).flatMap(([words, value]) =>
      words.split(/\s+/).map((word) => [word, value] as const),
    ),
  );
/** Whether a word is one of a list. */
const among = (words: string) => {
  const all = new Set(words.split(/\s+/));
  return (word: string) => all.has(word);
};

/** Whom or what a word calls: a module's records, or the one a column is about. */
const CALLED = each<Thing>({
  [`accountant admin administrator advisor agent applicant assignee assistant attendee auditor author
  barber beneficiary bidder borrower broker buyer candidate captain cashier chef child cleaner client
  coach consultant contact cook coordinator courier creditor customer debtor delegate dentist
  designer director doctor donor driver editor employee engineer father founder guard guardian guest
  guide head heir holder host imam inspector instructor insured investor judge kid landlord lawyer
  lead leader
  lender manager mechanic member mentor mother muezzin nanny nurse officer operator organizer owner
  parent participant passenger patient payee payer person pharmacist photographer pilgrim pilot
  player principal pupil receiver recipient referee relative renter reporter representative requester
  resident reviewer secretary seller sender sheikh signatory speaker specialist spouse student
  subscriber supervisor surgeon tailor teacher technician tenant therapist trainee trainer translator
  traveler traveller user visitor volunteer waiter winner witness worker writer`]: 'person',
  [`academy agency association bakery business cafe carrier charity clinic club company contractor
  distributor employer establishment factory farm firm gym hospital hotel institute insurer
  kindergarten laboratory laundry library manufacturer merchant nursery organization partner party
  pharmacy provider publisher resort restaurant salon school shop sponsor store studio supermarket
  supplier university vendor`]: 'company',
  'asset device equipment good item line material part product supply tool': 'product',
  'procedure service treatment': 'service',
  'beverage dish drink food meal recipe': 'dish',
  'course lesson program training workshop': 'course',
  'apartment estate flat land property villa': 'property',
  'automobile bus car trailer truck van vehicle': 'vehicle',
  'attachment document file media upload': 'file',
  'feedback rating review testimonial': 'review',
  'faq question': 'question',
  bank: 'bank',
  'color colour': 'color',
  country: 'country',
  'province region': 'region',
  governorate: 'governorate',
  city: 'city',
});
export const thingCalled = (word: string): Thing | undefined => CALLED.get(word);

/** What only sounds like somebody, by its ending. */
const isObject = among(
  `binder boiler breaker buffer burger center chapter charger checklist coffee color committee
  computer container cooler counter cover degree door drawer elevator error factor fee filter flavor
  floor flower flyer folder freezer gender generator header heater indicator layer ledger letter
  list master matter meter mixer monitor motor number other paper parameter playlist poster powder
  power printer projector quarter register river router scanner scooter sector semester sensor
  server shelter shower slider sticker theater tier timer tower tracker trailer transformer tree
  trigger vector voucher washer water weather wishlist`,
);
/**
 * What a column is about, by the word before what it says: `customer` in `customer_phone`. No list
 * has everyone, but whoever does something mostly sounds like it: a rider, a typist, a trustee.
 */
export const thingOf = (word: string): Thing | undefined =>
  CALLED.get(word) ??
  (/(ee|er|ian|ist|man|or)$/.test(word) && !isObject(word) && !titled(word) ? 'person' : undefined);

/** What is sold, taught or served: its price and its kind are read the same way. */
export const GOODS: readonly Thing[] = ['product', 'service', 'dish', 'course'];

/** Young enough to have a guardian. */
export const isChild = among('child kid pupil student');
/** What somebody writes in: their name on it is their own. */
export const isWrittenIn = among(
  'application appointment booking complaint enquiry inquiry lead message order request reservation ticket',
);
/** What somebody says to somebody. */
export const isMessage = among('chat enquiry inquiry message');
/** What has a school subject. */
export const isTaught = among(
  'assignment class exam grade homework lesson mark quiz section student teacher test timetable',
);
/** What is in a list because it has happened: its day is behind it. */
export const hasHappened = among(
  `accident attendance call claim donation entry examination expense incident inspection log movement payment
  prescription purchase reading receipt record refund result return sale timesheet transaction
  transfer vaccination violation`,
);
/** What people come to in the morning and leave in the afternoon. */
export const isWorkday = among('attendance shift timesheet');
/** Being away from work. */
export const isLeave = among('absence leave vacation');
/** What people come or are away for some days. */
export const isStay = among(
  'absence booking flight guest journey leave rental reservation stay tour travel trip vacation',
);
/** They leave first, then arrive. */
export const isTrip = among('flight journey tour travel trip');
/** What lasts days or weeks, whatever hour it starts at. */
export const lastsWeeks = among(
  `ad advertisement banner campaign coupon course deal discount offer poll program project promotion
  season semester survey term`,
);
/** What is for a year, then renewed. */
export const lastsYear = among(
  `agreement card certificate contract insurance lease licence license membership permit policy
  registration subscription warranty`,
);

/** What is known by a number: what it is, and which. */
const NUMBERED: Readonly<Record<string, readonly [ar: string, which: string]>> = {
  bed: ['سرير', 'n'],
  desk: ['مكتب', 'n'],
  locker: ['خزانة', 'n'],
  room: ['غرفة', '100 + n'],
  table: ['طاولة', 'n'],
};
export const numberOf = (noun: string): string | undefined => NUMBERED[noun]?.[1];

/** What a record is called when it is none of those: by what is done, by its kind. */
const TITLES = each<string>({
  'activity appointment case incident issue job meeting order reminder request task ticket visit':
    'faker.title()',
  complaint: "faker.pick(['تأخر التوصيل', 'منتج تالف', 'خطأ في الفاتورة', 'سوء التعامل'])",
  'conference event exhibition festival': 'faker.event()',
  'announcement article blog news newsletter page post story': 'faker.headline()',
  'chat conversation enquiry inquiry message': 'faker.message()',
  'position role vacancy': 'faker.jobTitle()',
  'agreement contract': "faker.pick(['عقد توريد', 'عقد صيانة', 'عقد تشغيل', 'عقد استشارات'])",
  'ad advertisement banner coupon deal discount offer promotion':
    "faker.pick(['عرض نهاية الأسبوع', 'خصم العملاء الجدد', 'عروض رمضان', 'عرض اليوم الوطني'])",
  'membership package plan subscription':
    "faker.pick(['الباقة الأساسية', 'الباقة المتقدمة', 'باقة الأعمال'])",
  shift: "faker.pick(['الفترة الصباحية', 'الفترة المسائية', 'الفترة الليلية'])",
  holiday: "faker.pick(['يوم التأسيس', 'عيد الفطر', 'عيد الأضحى', 'اليوم الوطني'])",
  currency: "faker.pick(['ريال سعودي', 'دولار أمريكي', 'يورو', 'درهم إماراتي'])",
  subject: "faker.pick(['الرياضيات', 'العلوم', 'لغتي', 'اللغة الإنجليزية', 'المهارات الرقمية'])",
  'exam quiz test': "faker.pick(['اختبار قصير', 'اختبار منتصف الفصل', 'الاختبار النهائي'])",
  book: "faker.pick(['مبادئ الإدارة', 'أساسيات المحاسبة', 'فن الحوار', 'حكايات من الصحراء'])",
  'medication medicine drug':
    "faker.pick(['باراسيتامول', 'أموكسيسيلين', 'أوميبرازول', 'فيتامين د'])",
  address: "faker.pick(['المنزل', 'العمل', 'بيت العائلة'])",
  'device machine':
    "faker.pick(['جهاز بصمة', 'طابعة', 'كاميرا مراقبة', 'حاسب محمول', 'جهاز نقاط بيع'])",
  'equipment tool': "faker.pick(['مولد كهربائي', 'رافعة شوكية', 'مضخة مياه', 'سقالة معدنية'])",
  mosque: "faker.pick(['جامع الهدى', 'جامع الإيمان', 'مسجد التقوى', 'مسجد النور'])",
  'bid tender': "faker.pick(['توريد أجهزة مكتبية', 'صيانة المباني', 'أعمال النظافة والتشغيل'])",
  prayer: "faker.pick(['الفجر', 'الظهر', 'العصر', 'المغرب', 'العشاء'])",
  season: "faker.pick(['الشتاء', 'الربيع', 'الصيف', 'الخريف'])",
  skill: "faker.pick(['التصوير', 'الترجمة', 'البرمجة', 'تنظيم الفعاليات'])",
  auction: '`مزاد ${faker.brand()}`',
  'building tower': '`برج ${faker.brand()}`',
  camp: '`مخيم ${faker.brand()}`',
  campaign: '`حملة ${faker.brand()}`',
  chalet: '`شاليه ${faker.brand()}`',
  compound: '`مجمع ${faker.brand()}`',
  'championship cup league tournament': '`بطولة ${faker.brand()}`',
  'garden park': '`حديقة ${faker.brand()}`',
  group: '`مجموعة ${faker.brand()}`',
  hall: '`قاعة ${faker.brand()}`',
  project: '`مشروع ${faker.brand()}`',
  stadium: '`ملعب ${faker.brand()}`',
  team: '`فريق ${faker.brand()}`',
  department: 'faker.department()',
  major: 'faker.major()',
  nationality: 'faker.nationality()',
  qualification: 'faker.qualification()',
  specialty: 'faker.specialty()',
  tag: 'faker.tag()',
  unit: 'faker.unit()',
});
/** What is called by where it is, or by what is in it. */
const PLACED = each<readonly [text: string, of: Thing]>({
  branch: ['`فرع ${@.name}`', 'city'],
  office: ['`مكتب ${@.name}`', 'city'],
  'station stop': ['`محطة ${@.name}`', 'city'],
  'flight journey tour travel trip': ['`رحلة ${@.name}`', 'city'],
  warehouse: ['`مستودع ${@.name}`', 'city'],
  zone: ['`شمال ${@.name}`', 'city'],
  'district neighborhood neighbourhood': ['@.district', 'address'],
  street: ['@.street', 'address'],
  category: ['@.category', 'product'],
});
interface Title {
  text: string;
  of?: Thing;
  /** When nothing else reads that thing. */
  alone?: string;
}
/** A name that says nothing of what it names: «واحة الندى». */
export const BRANDED = { text: '@.brand', of: 'called', alone: 'faker.brand()' } as const;
export function titled(word: string): Title | undefined {
  const [kind, which] = NUMBERED[word] ?? [];
  if (kind) return { text: `\`${kind} \${${which}}\`` };
  const [placed, of] = PLACED.get(word) ?? [];
  if (placed) return { text: placed, of };
  const text = TITLES.get(word);
  if (!text?.includes(BRANDED.alone)) return text === undefined ? undefined : { text };
  return { ...BRANDED, text: text.replace(BRANDED.alone, BRANDED.text), alone: text };
}

/** A company that says what it is before its name: «مطعم واحة الندى», `Wahat Alnada Restaurant`. */
export const PLACES_OF_WORK: Readonly<Record<string, readonly [ar: string, en: string]>> = {
  academy: ['أكاديمية', 'Academy'],
  association: ['جمعية', 'Association'],
  bakery: ['مخبز', 'Bakery'],
  cafe: ['مقهى', 'Cafe'],
  charity: ['جمعية', 'Charity'],
  clinic: ['عيادة', 'Clinic'],
  club: ['نادي', 'Club'],
  factory: ['مصنع', 'Factory'],
  farm: ['مزرعة', 'Farm'],
  gym: ['نادي', 'Gym'],
  hospital: ['مستشفى', 'Hospital'],
  hotel: ['فندق', 'Hotel'],
  institute: ['معهد', 'Institute'],
  kindergarten: ['روضة', 'Kindergarten'],
  laboratory: ['مختبر', 'Laboratory'],
  laundry: ['مغسلة', 'Laundry'],
  library: ['مكتبة', 'Library'],
  nursery: ['حضانة', 'Nursery'],
  pharmacy: ['صيدلية', 'Pharmacy'],
  publisher: ['دار', 'Press'],
  resort: ['منتجع', 'Resort'],
  restaurant: ['مطعم', 'Restaurant'],
  salon: ['صالون', 'Salon'],
  school: ['مدرسة', 'School'],
  shop: ['متجر', 'Shop'],
  store: ['متجر', 'Store'],
  studio: ['استوديو', 'Studio'],
  supermarket: ['سوبرماركت', 'Supermarket'],
  university: ['جامعة', 'University'],
};

/** A text the seed has in English too: `englishOf` it. */
export const isSpoken = (text: string) =>
  /^faker\.(brand|department|description|event|headline|jobTitle|major|nationality|paragraph|qualification|relation|sentence|specialty|tag|title|unit)\(/.test(
    text,
  );
/** What things say in both languages: `nameEn` is beside `name`. */
export const isInBoth = among(
  `activity answer brand category city color district familyName fatherName firstName fullName
  governorate grandfatherName kind make model name plate question region street`,
);

/** Lists nobody keeps the same name twice in, and how many each gets. */
const FEW = each<number>({
  [`bank bed branch category city color colour country department desk district governorate locker
  major nationality neighborhood neighbourhood office province region room specialty table tag unit
  warehouse`]: 8,
  'qualification role subject': 5,
  'currency holiday': 4,
  'package plan shift': 3,
});
export const oneOfAKind = (noun: string): number | undefined => FEW.get(noun);

/** `InvoiceItem` → `item`: what one of the module's records is. */
export const nounOf = (n: Pick<Names, 'model'>): string =>
  (/[A-Z][a-z0-9]*$/.exec(n.model)?.[0] ?? n.model).toLowerCase();
