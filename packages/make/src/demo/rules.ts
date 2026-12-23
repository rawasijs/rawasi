import type { Thing } from './nouns';

/**
 * What a column holds, by what it is called: the words it ends in (`email` is `email` and
 * `customer_email`), its value, the thing it is read from (`@` in the value), and the value when no
 * other column of the row tells of that thing. The first that matches wins.
 */
export type Rule = readonly [words: string, value: string, of?: Thing | 'goods', alone?: string];

/** What a record of a thing's own is called. */
const NAME = 'name|title|label';
const IMAGE = '(avatar|banner|cover|icon|image|logo|photo|picture|thumbnail)(_url|_link)?';
const LONG =
  'about|abstract|bio|body|caption|content|description|details|excerpt|instructions|overview|summary|terms';
export const BIRTHDAYS = 'birth|birth_?date|birthday|date_of_birth|dob';

// ── What only a thing's own columns say, or the ones that name it ─────────────

interface Own {
  texts: readonly Rule[];
  numbers?: readonly Rule[];
}
const PRICES: readonly Rule[] = [
  ['(discounted|offer|promo|sale|special)_price', '(@.price / 10) * 8'],
  ['compare_at|(compare(_at)?|list|old|original|regular)_price', '(@.price / 10) * 12'],
  ['price(_per_[a-z]+)?', '@.price', undefined, 'faker.money(50, 3000)'],
  ['cost', '(@.price / 10) * 7', undefined, 'faker.money(50, 2000)'],
];
const GOODS = {
  texts: [
    [NAME, '@.name'],
    ['(sub_?)?category|kind|section|type', '@.category'],
    [LONG, 'faker.description()'],
  ],
  numbers: PRICES,
} as const satisfies Own;

const PLACE: Own = {
  texts: [
    ['name', '@.name'],
    ['code', '@.code'],
  ],
};

export const OWN: Readonly<Partial<Record<Thing, Own>>> = {
  person: {
    texts: [
      ['name', '@.name', undefined, 'faker.personName()'],
      ['title', 'faker.jobTitle(@.gender)', undefined, 'faker.jobTitle()'],
    ],
    numbers: [
      ['height', 'faker.int(150, 190)'],
      ['weight', 'faker.int(50, 110)'],
    ],
  },
  company: {
    texts: [
      ['brand|(brand|trade)_name', '@.brand', undefined, 'faker.brand()'],
      ['(legal_)?name', '@.name'],
      ['email(_address)?', '@.email'],
      ['(phone|telephone|landline)(_number|_no)?', '@.phone', undefined, 'faker.landline()'],
    ],
  },
  bank: {
    texts: [
      ['name', '@.name'],
      ['code', '@.swift'],
    ],
  },
  country: {
    texts: [
      ['name', '@.name'],
      ['nationality', '@.nationality ?? @.name'],
      ['(calling|dial(ing)?|phone)_code', "@.dialCode ?? '+966'"],
      ['iso_?3', '@.iso3'],
      ['code|iso(_?2)?(_code)?', '@.code'],
    ],
  },
  region: PLACE,
  governorate: PLACE,
  city: PLACE,
  property: {
    texts: [
      [NAME, '@.name'],
      ['category|kind|type', '@.kind'],
      ['direction|facade|facing', "faker.pick(['شمال', 'جنوب', 'شرق', 'غرب'])"],
      [LONG, 'faker.description()'],
    ],
    numbers: [
      ['area|size|space', '@.area'],
      ['(bed)?rooms?', '@.rooms'],
      ['bathrooms?', '@.bathrooms'],
      ['price', '@.price'],
      ['monthly_rent|rent_(monthly|per_month)', 'faker.money(1500, 12_000)'],
      ['rent', '@.rent'],
    ],
  },
  product: {
    texts: [
      ...GOODS.texts,
      ['model', '`${faker.letters(2)}-${faker.digits(3)}`'],
      ['unit(_of_measure)?|uom', "faker.pick(['قطعة', 'علبة', 'كرتون'])"],
    ],
    numbers: GOODS.numbers,
  },
  service: {
    texts: GOODS.texts,
    numbers: [...PRICES, ['duration|minutes', '@.minutes']],
  },
  dish: GOODS,
  course: {
    texts: GOODS.texts,
    numbers: [...PRICES, ['duration|hours', '@.hours']],
  },
  vehicle: {
    texts: [
      [NAME, '`${@.make} ${@.model}`'],
      ['brand|make|manufacturer', '@.make'],
      ['model', '@.model'],
      ['body|category|kind|type', '@.kind'],
      ['colou?r', '@.color'],
    ],
    numbers: [['(model_)?year', '@.year']],
  },
  color: {
    texts: [
      ['name', '@.name'],
      ['code|hex|value', '@.hex'],
    ],
  },
  file: {
    texts: [
      [NAME, '@.name'],
      ['type', '@.type'],
      ['link|path|url', "'https://example.com/file.pdf'"],
    ],
    numbers: [['bytes|size', '@.size']],
  },
  review: {
    texts: [['body|comments?|content|description|message|notes?|review|text', '@.comment']],
    numbers: [['rating|score|stars', '@.rating']],
  },
  question: {
    texts: [
      [`question|${NAME}`, '@.question'],
      ['answer|body|content|description|reply|text', '@.answer'],
    ],
  },
};

/** Beside a child, whoever is named is their guardian. */
export const OF_CHILDREN: readonly Rule[] = [
  [
    'relation(ship)?',
    "faker.relation(@.gender, 'child')",
    'person',
    "faker.relation('male', 'child')",
  ],
];
/** Beside a rating, what is said is as happy as its stars. */
export const RATED: readonly Rule[] = [
  ['comments?|feedback|notes?|review', '@.comment', 'review', 'faker.note()'],
];

const LEAVES = "faker.pick(['سنوية', 'مرضية', 'اضطرارية'])";
/** Why somebody is away from work. */
export const OF_LEAVES: readonly Rule[] = [
  ['kind|type', LEAVES],
  ['reason', "faker.pick(['ظرف عائلي', 'موعد طبي', 'سفر'])"],
];

/** What a message says is what somebody asks. */
export const OF_MESSAGES: readonly Rule[] = [['body|content|message|text', 'faker.message()']];
/** Where a player plays. */
export const OF_PLAYERS: readonly Rule[] = [
  ['position|role', "faker.pick(['حارس مرمى', 'مدافع', 'لاعب وسط', 'مهاجم'])"],
];

// ── What any column says ──────────────────────────────────────────────────────

export const STRINGS: readonly Rule[] = [
  // A person's.
  ['email(_address)?', '@.email', 'person', 'faker.email()'],
  ['ext(ension)?(_number|_no)?', 'faker.digits(4)'],
  ['fax|landline|telephone|(fax|land|office)_(line|no|number|phone)', 'faker.landline()'],
  ['(mobile|phone|whatsapp)(_number|_no)?', '@.mobile', 'person', 'faker.mobile()'],
  ['(first|given)_name', '@.firstName', 'person'],
  ['(family|last)_name|surname', '@.familyName', 'person'],
  ['(father|middle|second)_name', '@.fatherName', 'person'],
  ['(grandfather|third)_name', '@.grandfatherName', 'person'],
  ['full_name', '@.fullName', 'person'],
  ['(bride|daughter|mother|sister|wife)_name', "faker.personName('female')"],
  ['(brother|groom|husband|son)_name', "faker.personName('male')"],
  // Any other could be somebody's.
  ['(facebook|instagram|linkedin|snapchat|telegram|tiktok|twitter)(_[a-z]+)?', "'example'"],
  ['login|user_?name', '@.username', 'person', 'faker.username()'],
  ['account_name|[a-z]+ed_(by|to)', 'faker.personName()'],
  ['gender|sex', '@.gender', 'person', "faker.pick(['male', 'female'])"],
  ['nationality', 'faker.nationality(@.gender)', 'person', 'faker.nationality()'],
  [
    'marital_status',
    "faker.pick(@.gender === 'male' ? ['أعزب', 'متزوج'] : ['عزباء', 'متزوجة'])",
    'person',
    "faker.pick(['أعزب', 'متزوج'])",
  ],
  [
    'job|job_title|occupation|position|profession',
    'faker.jobTitle(@.gender)',
    'person',
    'faker.jobTitle()',
  ],
  ['(contract|employment)_type', "faker.pick(['دوام كامل', 'دوام جزئي', 'عن بُعد'])"],
  ['leave_type', LEAVES],
  ['relation(ship)?', 'faker.relation(@.gender)', 'person', 'faker.relation()'],
  ['degree|education|qualification', 'faker.qualification()'],
  ['field_of_study|major', 'faker.major()'],
  ['speciali[sz]ation|speciali?ty', 'faker.specialty()'],
  ['(iqama|residency)(_number|_no|_id)?', "faker.nationalId('resident')"],
  ['national_id|(id|identity|national_id)_(number|no)', 'faker.nationalId()'],
  ['passport(_number|_no)?', '`${faker.letters(1)}${faker.digits(8)}`'],
  ['blood(_group|_type)?', "faker.pick(['A+', 'B+', 'O+', 'AB+', 'O-'])"],
  ['diagnosis', "faker.pick(['نزلة برد', 'التهاب الحلق', 'صداع نصفي', 'ارتفاع ضغط الدم'])"],
  ['medication|medicine|drug(_name)?', "faker.pick(['باراسيتامول', 'أموكسيسيلين', 'فيتامين د'])"],
  ['ingredients', "'أرز، دجاج، بصل، طماطم، بهارات'"],
  ['skills', "faker.pick(['التصوير والمونتاج', 'الترجمة والكتابة', 'تنظيم الفعاليات'])"],
  ['allerg(ies|y)', "faker.pick(['لا يوجد', 'الفول السوداني', 'الحليب ومشتقاته', 'البنسلين'])"],
  ['dosage|dose', "faker.pick(['حبة كل 8 ساعات', 'حبة كل 12 ساعة', 'مرة واحدة يوميًا'])"],
  ['class(room)?|grade|level', "faker.pick(['الأول', 'الثاني', 'الثالث', 'الرابع'])"],
  ['semester|term', "faker.pick(['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'])"],
  // A company's, and money's.
  ['(commercial_registration|cr)(_number|_no)?', '@.crNumber', 'company', 'faker.crNumber()'],
  ['(tax|vat)(_number|_no|_id)?', '@.vatNumber', 'company', 'faker.vatNumber()'],
  ['(commercial|legal)_name', '@.name', 'company'],
  ['trade_name', '@.brand', 'company', 'faker.brand()'],
  ['activity|industry|sector', '@.activity', 'company'],
  ['iban', 'faker.iban()'],
  ['bic|swift(_code)?', '@.swift', 'bank'],
  ['currency(_code)?', "'SAR'"],
  ['(delivery|shipping)_(method|type)', "faker.pick(['توصيل', 'شحن سريع', 'استلام من الفرع'])"],
  ['(payment_)?method|payment_type', "faker.pick(['مدى', 'بطاقة ائتمانية', 'تحويل بنكي', 'نقدًا'])"],
  // A place's.
  ['country_(code|iso)', '@.code', 'country'],
  ['(calling|dial(ing)?|phone)_code', "'+966'"],
  ['short_address', '@.shortAddress', 'address'],
  ['address|location|venue', '`${@.street}، ${@.district}، ${@.city}`', 'address'],
  ['city(_name)?', '@.city', 'address', 'faker.city().name'],
  ['(district|neighbou?rhood)(_name)?', '@.district', 'address'],
  ['street(_name)?', '@.street', 'address'],
  ['building_(number|no)', '@.buildingNumber', 'address'],
  ['additional_(number|no)', '@.additionalNumber', 'address'],
  ['postcode|(postal|zip)(_code)?', '@.postalCode', 'address'],
  ['governorate(_name)?', '@.governorate', 'address'],
  ['(province|region)(_name)?', '@.region', 'address'],
  ['lat(itude)?', 'String(@.lat)', 'address'],
  ['lng|lon(gitude)?', 'String(@.lng)', 'address'],
  ['(location|maps?)_(link|url)', '`https://maps.google.com/?q=${@.lat},${@.lng}`', 'address'],
  ['(apartment|door|flat|gate|room|seat|shelf|table)_(number|no)', 'String(faker.int(1, 300))'],
  ['floor', "faker.pick(['الأرضي', 'الأول', 'الثاني', 'الثالث'])"],
  ['facade|facing', "faker.pick(['شمال', 'جنوب', 'شرق', 'غرب'])"],
  ['destination|origin', 'faker.city().name'],
  // A thing's.
  ['(sub_?)?category(_name)?', '@.category', 'goods', 'faker.product().category'],
  ['plate(_number|_no)?', '@.plate', 'vehicle', 'faker.plate()'],
  ['chassis(_number|_no)?|vin', 'faker.code(17)'],
  ['fuel(_type)?', "faker.pick(['بنزين', 'ديزل', 'هجين', 'كهرباء'])"],
  ['gear(box)?|transmission', "faker.pick(['أوتوماتيك', 'يدوي'])"],
  ['barcode|ean|gtin|isbn', 'faker.barcode()'],
  ['colou?r_(code|hex)|hex', '@.hex', 'color'],
  ['fabric|material', "faker.pick(['خشب', 'معدن', 'زجاج', 'بلاستيك', 'قطن', 'جلد'])"],
  ['(content|file|media|mime)_type|mime', '@.type', 'file'],
  ['measure|uom', 'faker.unit()'],
  ['size', "faker.pick(['S', 'M', 'L', 'XL'])"],
  ['group|kind|tags?|type', 'faker.tag()'],
  ['stage|state|status', "faker.pick(['جديد', 'قيد التنفيذ', 'مكتمل'])"],
  ['priority|severity', "faker.pick(['عالية', 'متوسطة', 'منخفضة'])"],
  ['action|operation', "faker.pick(['إضافة', 'تعديل', 'حذف'])"],
  ['decision|outcome|result|verdict', "faker.pick(['مقبول', 'مرفوض', 'قيد المراجعة'])"],
  ['direction', "faker.pick(['وارد', 'صادر'])"],
  ['cycle|frequency|interval|period|recurrence', "faker.pick(['شهري', 'ربع سنوي', 'سنوي'])"],
  // Where a visitor came from, and codes.
  ['channel|source', "faker.pick(['الموقع', 'واتساب', 'إحالة', 'زيارة'])"],
  ['ip(_address)?', 'faker.ip()'],
  ['mac(_address)?', 'faker.mac()'],
  ['version', '`${faker.int(1, 17)}.${faker.int(0, 9)}`'],
  ['browser|user_agent', 'faker.userAgent()'],
  ['device(_[a-z]+)?', "faker.pick(['iPhone', 'Samsung Galaxy', 'iPad', 'Windows'])"],
  ['language|locale', "faker.pick(['ar', 'en'])"],
  ['time_?zone', "'Asia/Riyadh'"],
  // `faker.image()` is longer than a short text holds.
  [IMAGE, "'https://example.com/image.png'"],
  [
    '(attachment|contract|cv|document|file|invoice|pdf|receipt|report|resume)_(link|url)',
    "'https://example.com/file.pdf'",
  ],
  ['link|site|url|website', '@.website', 'company', 'faker.website()'],
  ['path', '`/${faker.digits(4)}`'],
  ['checksum|guid|hash|md5|password|secret|sha[0-9]*|signature|token|uuid', 'faker.uuid()'],
  ['(access|activation|otp|pin|verification)(_code)?', 'faker.digits(6)'],
  ['(coupon|discount|gift|invitation|promo|referral|voucher)(_code)?', 'faker.code()'],
  [
    '(account|deed|licen[cs]e|permit|policy|receipt|serial|tracking|transaction)(_number|_no|_id)?',
    'faker.digits(10)',
  ],
  // A day, a time of it, and one of the week.
  [BIRTHDAYS, 'faker.birthDate(today)'],
  ['date', 'faker.date(today, -15, 60)'],
  ['(business|office|opening|working)_hours', "'من السبت إلى الخميس، 9 صباحًا – 10 مساءً'"],
  ['clos(es|ing)(_time|_hour)?', "faker.time('21:00', '23:00')"],
  ['(ends?|finish|to|until)_(hour|time)', "faker.time('14:00', '18:00')"],
  ['(begins?|from|open(s|ing)?|starts?)_(hour|time)', "faker.time('07:00', '10:00')"],
  ['hours?|time', 'faker.time()'],
  [
    'day(_of_week)?|week_?day',
    "faker.pick(['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس'])",
  ],
  // Texts.
  ['comments?|feedback|notes?|reason|remarks?', 'faker.note()'],
  ['messages?|reply', 'faker.message()'],
  ['question', '@.question', 'question'],
  ['answer', '@.answer', 'question'],
  ['goals?|objectives?|purpose', 'faker.title()'],
  [LONG, 'faker.sentence()'],
];
/** What a long text says otherwise. */
export const TEXTS: readonly Rule[] = [
  [LONG, 'faker.paragraph()'],
  [IMAGE, 'faker.image()'],
];

export const INTS: readonly Rule[] = [
  ['copies|qty|quantity', '@', 'quantity'],
  ['nights(_count)?', '@', 'days'],
  ['days(_count)?', '@', 'days', 'faker.int(1, 30)'],
  ['[a-z]+s_per_[a-z]+', 'faker.int(1, 12)'],
  ['installments(_count)?', 'faker.pick([3, 6, 12, 24])'],
  ['count|inventory|stock', 'faker.int(1, 50)'],
  [
    '(adults|attendees|children|dependents|family_members|guests|passengers|people|persons|seats|servings)(_count)?',
    'faker.int(1, 8)',
  ],
  ['capacity', 'faker.int(2, 30) * 10'],
  ['floors?|levels?|storeys?', 'faker.int(1, 12)'],
  ['(bath|bed)?rooms?', 'faker.int(1, 6)'],
  ['age', 'faker.int(18, 60)'],
  ['distance', 'faker.int(1, 900)'],
  ['experience|years', 'faker.int(1, 20)'],
  ['year(_[a-z]+)?', 'faker.int(2010, Number(today.slice(0, 4)))'],
  ['area|size|space', 'faker.int(60, 900)'],
  ['discount(_[a-z]+)?|(commission|interest)(_[a-z]+)?|rate', 'faker.int(1, 10) * 5'],
  ['percent|percentage|progress', 'faker.int(0, 20) * 5'],
  // Of a place or of something sold: what everyone who rated it says.
  ['rating|score|stars', '@.rating', 'review', 'faker.int(3, 5)'],
  ['duration|minutes', '@.minutes', 'appointment', 'faker.int(2, 24) * 5'],
  ['hours', '@.hours', 'course', 'faker.int(1, 40)'],
  ['months?', 'faker.int(1, 12)'],
  ['line|no|number|order|position|priority|rank|sequence|serial|sort', 'n'],
  ['calories', 'faker.int(8, 90) * 10'],
  ['pages', 'faker.int(5, 50) * 10'],
  ['heart_rate|pulse', 'faker.int(60, 100)'],
  ['kilomet(er|re)s|km|mileage|odometer', 'faker.int(5000, 250_000)'],
  ['clicks|downloads|followers|likes|shares|subscribers|views|visits|votes', 'faker.int(0, 5000)'],
  ['bytes|file_size', '@.size', 'file'],
];
/** Beside a file's name, how big it is. */
export const OF_FILES: readonly Rule[] = [['size', '@.size', 'file']];
/** Of an exam: out of a hundred. */
export const OF_EXAMS: readonly Rule[] = [
  ['(full|max(imum)?|total)_(degrees?|grades?|marks?|points|scores?)|out_of', '100'],
  ['degrees?|grades?|marks?|points|scores?', 'faker.int(10, 20) * 5'],
];
/** What is left to pay. */
export const OWED =
  '(amount|balance|total)_(due|left|remaining)|(due|remaining)_(amount|balance|total)|outstanding(_[a-z]+)?|remaining';
/** In halalas. */
export const MONEY: readonly Rule[] = [
  ['(tax|vat)(_amount|_total)?', 'vatOf(@)', 'total', 'faker.money(10, 500)'],
  [
    '(amount|total)_(before|without)_(tax|vat)|net(_amount|_total)?|subtotal',
    '@ - vatOf(@)',
    'total',
  ],
  ['(amount|total)_paid|paid(_amount)?', 'faker.pick([0, @ / 2, @])', 'total'],
  ['discount(_[a-z]+)?', 'faker.pick([0, @ / 10])', 'total', 'faker.money(10, 300)'],
  [OWED, '@', 'total'],
  ['(delivery|shipping)(_(charges?|costs?|fees?|price))?', 'faker.money(10, 50)'],
  ['(cost|price|rate)_per_(gram|kg|kilo|km|lit(er|re)|minute|page|piece)', 'faker.money(2, 60)'],
  ['(cost|price|rate)_per_[a-z0-9]+', 'faker.money(50, 500)'],
  ['price|rate', '@.price', 'goods', 'faker.money(50, 3000)'],
  ['cost', '(@.price / 10) * 7', 'goods', 'faker.money(50, 2000)'],
  ['(monthly_)?installment(_amount)?', 'faker.money(200, 2000)'],
  ['(income|salar(y|ies)|wages?)(_[a-z]+)?', 'faker.money(4000, 25_000)'],
  ['allowances?|bonus(es)?|incentives?|overtime', 'faker.money(300, 3000)'],
  ['absences?|deductions?|gosi', 'faker.money(50, 500)'],
  ['rent(_[a-z]+)?', 'faker.money(1500, 12_000)'],
  ['deposit(_[a-z]+)?|down_payment', '@ / 2', 'total', 'faker.money(50, 1000)'],
  ['(commission|fees?|fine|penalty)(_[a-z]+)?', 'faker.money(50, 1000)'],
  ['amount|total(_[a-z]+)?', '@', 'total'],
  ['balance|value', 'faker.money(100, 20_000)'],
  ['budget|capital|revenue|sales|target', 'faker.money(10_000, 500_000)'],
];
export const BOOLEANS: readonly Rule[] = [
  ['active|available|enabled|published|verified|visible', 'faker.boolean(0.9)'],
  ['archived|blocked|cancell?ed|deleted|featured|hidden|urgent|vip', 'faker.boolean(0.1)'],
];

// ── Days and hours ────────────────────────────────────────────────────────────

const AT = '(_at|_date|_day|_for|_on|_time)?';
/** The first of `words` a column ends in begins something, and the second ends it. */
const span = (
  of: Thing,
  [begins, starting]: readonly [words: string, value: string],
  [ends, ending, alone]: readonly [words: string, value: string, alone?: string],
): readonly Rule[] => [
  [`(${begins})${AT}`, starting, of],
  [`(${ends})${AT}`, ending, of, alone],
];
/** What takes hours, a visit or a trip: around now, on the hours people meet at. */
export const HOURS = span(
  'appointment',
  [
    'appointment|begins?|check_?in|departs?|departure|enter(ed|s)?|entry|from|meeting|scheduled|session|start(ed|s)?|visit',
    '@.startsAt',
  ],
  ['arrival|arrives?|check_?out|end(ed|s)?|exit(ed|s)?|finish(ed|es)?|left|to|until', '@.endsAt'],
);
/** A day at work: in the morning, and out in the afternoon. */
export const WORKDAY = span(
  'day',
  [
    'begins?|check_?in|clock_?in|from|start(ed|s)?',
    "new Date(businessInstant(@, faker.time('07:00', '09:00')))",
  ],
  [
    'check_?out|clock_?out|end(ed|s)?|to|until',
    "new Date(businessInstant(@, faker.time('15:00', '18:00')))",
  ],
);
/** Some days: a stay, a hired car. */
const DAYS = ['faker.date(@, 1, 7)', 'faker.date(today, -15, 30)'] as const;
export const STAY = span(
  'from',
  ['check_?in|pick_?up', '@'],
  ['check_?out|drop_?off|return', ...DAYS],
);
/** Who comes for some days leaves after them, and who travels comes back. */
export const VISIT = span('from', ['arriv(al|es?)', '@'], ['depart(s|ure)?', ...DAYS]);
export const TRIP = span('from', ['depart(s|ure)?', '@'], ['arriv(al|es?)', ...DAYS]);
/** Or a leave, from its first day to its last. */
export const LEAVE = span(
  'from',
  ['begins?|check_?in|from|pick_?up|starts?', '@'],
  ['check_?out|drop_?off|ends?|return|to|until', ...DAYS],
);
/** A year: some have ended, a few are about to. */
export const YEAR = span(
  'start',
  ['begins?|effective|from|issued?|sign(ed)?|starts?', '@'],
  [
    'ends?|expir(ation|es|y)|finish(es)?|renewal|to|until',
    'faker.date(@, 365, 365)',
    'faker.date(today, -15, 349)',
  ],
);
/** What began something: a while ago, before anything else that was done of it. */
export const BEGAN = `(begins?|began|created|from|invoice|issued?|opened|order(ed)?|placed|received|regist(ered|ration)|request(ed)?|since|sign(ed)?|start(ed|s)?|submitted|admi(ssion|tted)|enrol(l?ed|l?ment))${AT}`;
/** Years ago: an employee's first day, a company's. */
export const LONG_AGO = `(established|founded|hir(e|ed|ing)|join(ed|ing)?|purchased?)${AT}`;
/** What was done since: paid, sent, read. */
export const DONE = `(accident|incident|last_[a-z]+|paid|payment|read|seen|sent|sold|spent|(?!estimated|expected|planned|scheduled)[a-z]+ed|bought|built|done|given|held|left|lost|made|taken|won|written)${AT}`;
/** What happens to few of them: a date most of a list has not. */
export const RARELY = '(archived|blocked|cancell?ed|deleted|refunded|rejected|suspended)(_[a-z]+)?';
