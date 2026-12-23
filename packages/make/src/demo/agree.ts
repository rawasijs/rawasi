import { inPairs, saidInEnglish } from './english';
import { OWED, RARELY } from './rules';
import { camel, inEither, isEnglish, type Column } from './values';

/**
 * Values that would not agree if each column were given its own: what a total is made of, a job
 * and the department it is in, the least and the most, what was done one after the other. Each is
 * made in a line before the row, and the columns read it.
 */

/** A row being written: the lines before it, and the value of each column. */
interface Draft {
  first: string[];
  values: Map<Column, string>;
  /**
   * The columns told in every row, though they may be empty: a sum needs all its parts. Or told
   * only when: what has not been sent has not been read.
   */
  told: Map<Column, string>;
}

/** Whether a column ends in one of `words`: `(email|phone)` in `customer_email`. */
export const endsIn = (words: string, column: string) =>
  new RegExp(`(^|_)(${words})$`).test(column);
export const isRare = (f: Column) => endsIn(RARELY, f.column);

/** What a column is the least or the most of: `salary` in `salary_from`, `age` in `max_age`. */
const LEAST = /^(?:(.+)_(?:from|min|minimum)|(?:from|min|minimum|opening|previous|starting)_(.+))$/;
const MOST = /^(?:(.+)_(?:to|max|maximum)|(?:closing|current|final|highest|to|max|maximum)_(.+))$/;
function boundOf(bound: RegExp, column: string): string | undefined {
  const [, before, after] = bound.exec(column) ?? [];
  return before ?? after;
}
/** What a column tells of, the least or the most of something being that thing. */
export const measured = (column: string) =>
  boundOf(LEAST, column) ?? boundOf(MOST, column) ?? column;

/** The columns given a value that looks like `value`. */
const given = ({ values }: Draft, value: RegExp) =>
  [...values].filter(([, text]) => value.test(text)).map(([field]) => field);
const columns = ({ values }: Draft, types: readonly Column['type'][]) =>
  [...values.keys()].filter((f) => types.includes(f.type));

/** Makes a column's value before the row, by the column's name. */
function named({ first, values }: Draft, field: Column): string {
  if (values.get(field) !== field.name) {
    first.push(`const ${field.name} = ${values.get(field)};`);
    values.set(field, field.name);
  }
  return field.name;
}
/** As `named`, for a part of a sum: told in every row. */
function part(draft: Draft, field: Column): string {
  draft.told.set(field, '');
  return named(draft, field);
}

/** What a record is searched by, until it is known which of its columns it is called by. */
export const SEARCHED = 'searchKey()';

function search(draft: Draft): void {
  const { values } = draft;
  const searched = [...values.keys()].find((f) => values.get(f) === SEARCHED);
  if (!searched) return;
  const texts = columns(draft, ['string']).filter((f) => f !== searched);
  const called = texts.find((f) => endsIn('label|name|subject|title', f.column)) ?? texts[0];
  if (!called) return void values.set(searched, "''");
  const read = values.get(called)!;
  values.set(searched, `searchKey(${/[(`]/.test(read) ? named(draft, called) : read})`);
}

function people(draft: Draft): void {
  const { first, values } = draft;
  const [titles, departments] = [/faker\.jobTitle\(/, /faker\.department\(/].map((word) => {
    const all = given(draft, word);
    return all.filter((f) => inEither(f.column) === inEither(all[0]!.column));
  });
  if (titles!.length > 0 && departments!.length > 0) {
    const [, made] = /(faker\.jobTitle\([^)]*\))/.exec(values.get(titles![0]!)!)!;
    first.push(`const job = ${made!.replace('jobTitle', 'job')};`);
    const said = (f: Column) => (values.get(f)!.startsWith('englishOf(') ? 'En' : '');
    for (const f of titles!) values.set(f, `job.title${said(f)}`);
    for (const f of departments!) values.set(f, `job.department${said(f)}`);
  }
  const [nationality] = given(draft, /^faker\.nationality\(/);
  const ids = given(draft, /^faker\.nationalId\(/);
  if (nationality && ids.length > 0) {
    const from = named(draft, nationality);
    // A citizen's starts with 1, a resident's with 2.
    for (const id of ids)
      values.set(id, `faker.nationalId(${from}.startsWith('سعودي') ? 'citizen' : 'resident')`);
  }
}

const LIST = /^faker\.pick\((\[.*\])\)$/;

/**
 * What a record says in two languages is one thing: the English of the very name beside it. Where
 * it may be left out, it is told in both or in neither.
 */
function languages(draft: Draft): void {
  const { first, values, told } = draft;
  for (const english of [...values.keys()].filter((f) => isEnglish(f.column))) {
    const what = inEither(english.column);
    const arabic = [...values.keys()].find((f) => f !== english && inEither(f.column) === what);
    if (!arabic) continue;
    if (arabic.optional && english.optional) {
      const has = camel(`has_${what}`);
      first.push(`const ${has} = faker.boolean(0.7);`);
      told.set(arabic, has).set(english, has);
    }
    const said = values.get(arabic)!;
    const [, list] = LIST.exec(said) ?? [];
    if (values.get(english)!.startsWith('englishOf(')) {
      const read = said.includes('(') ? named(draft, arabic) : said;
      values.set(english, `englishOf(${read})`);
    } else if (list && saidInEnglish(said) === values.get(english)) {
      first.push(`const [${arabic.name}, ${english.name}] = faker.pick(${inPairs(list)});`);
      for (const f of [arabic, english]) values.set(f, f.name);
    }
  }
}

const NUMBERS = ['bigint', 'decimal', 'int', 'money'] as const;

function ranges(draft: Draft): void {
  const numbers = columns(draft, NUMBERS);
  for (const from of numbers) {
    const of = boundOf(LEAST, from.column);
    const to = numbers.find((f) => of && f.type === from.type && boundOf(MOST, f.column) === of);
    if (!to) continue;
    const cost = /money|price|total/.test(draft.values.get(from)!);
    const more = !cost
      ? 'faker.int(1, 10)'
      : from.type === 'decimal'
        ? 'faker.int(500, 5000)'
        : 'faker.money(500, 5000)';
    draft.values.set(to, `${named(draft, from)} + ${more}`);
  }
}

const FEE = '(delivery|handling|shipping)(_(charges?|costs?|fees?|price))?|(booking|service)_fees?';

/** What is counted, by what each is told for: `price_per_meter` of an `area`. */
const COUNTED: Readonly<Record<string, string>> = {
  kg: 'weight(_kg)?|kilos?|quantity',
  kilo: 'weight(_kg)?|kilos?|quantity',
  m2: 'area(_[a-z0-9]+)?',
  meter: 'area(_[a-z0-9]+)?|met(er|re)s',
  sqm: 'area(_[a-z0-9]+)?',
};

/** What each costs, as many times: the price of a litre and the litres, a month's installment. */
function products({ first, values, told }: Draft): void {
  const draft = { first, values, told };
  const made = first.indexOf('const total = faker.money(100, 5000);');
  const [sum] = given(draft, /^(total|faker\.money\(100, 5000\))$/).filter((f) =>
    /^((grand_)?total(_(amount|cost|price))?|amount)$/.test(f.column),
  );
  if (!sum) return;
  const numbers = columns(draft, NUMBERS).filter((f) => f !== sum);
  for (const each of numbers) {
    const unit = /(?:^|_)(?:cost|fee|price|rate)_per_([a-z0-9]+)$/.exec(each.column)?.[1];
    const monthly = /^(monthly_)?(installment|payment)(_amount)?$/.test(each.column);
    const words = unit ? (COUNTED[unit] ?? `${unit}s`) : monthly && 'installments|months';
    const many = numbers.find(
      (f) => words && f.type === 'int' && new RegExp(`^(${words})(_count)?$`).test(f.column),
    );
    if (!many || each.type !== sum.type) continue;
    if (made >= 0) first.splice(made, 1);
    const all = `${part(draft, each)} * ${part(draft, many)}`;
    if (made >= 0) first.push(`const total = ${all};`);
    else values.set(sum, all);
    return;
  }
}

/** What was taken off a total, what was added to it, and what is left of it to pay. */
function totals(draft: Draft): void {
  const { first, values } = draft;
  const [discount] = given(draft, /^faker\.pick\(\[0, total \/ 10\]\)$/);
  const fees = columns(draft, NUMBERS).filter((f) => endsIn(FEE, f.column));
  const made = first.findIndex((line) => /^const total = .+ \* .+;$/.test(line));
  if (made >= 0 && (discount || fees.length > 0)) {
    const [line] = first.splice(made, 1);
    const goods = line!.slice('const total = '.length, -1);
    if (discount) values.set(discount, `faker.pick([0, (${goods}) / 10])`);
    const off = discount ? ` - ${part(draft, discount)}` : '';
    const more = fees.map((f) => ` + ${part(draft, f)}`).join('');
    first.push(`const total = ${goods}${off}${more};`);
  }
  const before = [...values.keys()].find(
    (f) => /^(amount|net(_[a-z]+)?|sub_?total)$/.test(f.column) && /^total\b/.test(values.get(f)!),
  );
  if (before) {
    const off = discount ? ` + ${part(draft, discount)}` : '';
    const more = fees.map((f) => ` - ${part(draft, f)}`).join('');
    // Where nobody tells of the VAT, it is in both.
    const taxed = [...values].some(([f, text]) => f !== before && text.includes('vatOf('));
    const all = !taxed && `${off}${more}` ? 'total' : values.get(before)!;
    values.set(before, `${all}${off}${more}`);
  }
  const [paid] = given(draft, /^faker\.pick\(\[0, total \/ 2, total\]\)$/);
  const [owed] = given(draft, /^total$/).filter((f) => endsIn(OWED, f.column));
  if (paid && owed) values.set(owed, `total - ${part(draft, paid)}`);
}

const EARNED = 'allowances?|bonus(es)?|commissions?|incentives?|overtime|pay|salary|wages?';
const TAKEN_OFF = 'absences?|advances?|deductions?|gosi|insurance|loans?|penalt(y|ies)';

/** A net salary is what is earned less what is taken off, a total cost what each thing cost. */
function sums(draft: Draft): void {
  const numbers = columns(draft, NUMBERS);
  const net = numbers.find((f) => /^(gross|net|total)_(pay|salary|wage)$/.test(f.column));
  const beside = (words: string) =>
    numbers.filter((f) => f !== net && f.type === net?.type && endsIn(words, f.column));
  const earned = beside(EARNED);
  const off = net?.column.startsWith('gross') ? [] : beside(TAKEN_OFF);
  if (net && earned.length > 0 && earned.length + off.length > 1) {
    const all = earned.map((f) => part(draft, f)).join(' + ');
    draft.values.set(net, [all, ...off.map((f) => part(draft, f))].join(' - '));
  }
  for (const total of numbers) {
    const what = /^total_(cost|day|expense|fee|hour|minute)s?$/.exec(total.column)?.[1];
    if (!what) continue;
    const parts = numbers.filter(
      (f) =>
        f !== total &&
        f.type === total.type &&
        endsIn(`${what}s?`, f.column) &&
        !/^(average|unit)_|_per_/.test(f.column),
    );
    if (parts.length > 1) draft.values.set(total, parts.map((f) => part(draft, f)).join(' + '));
  }
}

const TAKEN =
  '(attended|booked|confirmed|consumed|enrolled|joined|occupied|redeemed|registered|reserved|sold|spent|taken|used)(_[a-z]+)?';
const LEFT =
  '(available|balance|free|left|remaining|vacant)(_[a-z]+)?|[a-z]+_(available|left|remaining)';
/** What some is taken of: the seats of a trip, the budget of a project. */
const WHOLE = {
  int: 'capacity|limit|quantity|quota|seats|stock|(annual|entitled|max|total)_[a-z_]+',
  money: 'budget|(credit_)?limit|value',
} as const;

/** Never more taken than there is, and what is left is the rest. */
function wholes(draft: Draft): void {
  for (const type of ['int', 'money'] as const) {
    const numbers = columns(draft, [type]);
    const of = (words: string) => numbers.find((f) => new RegExp(`^(${words})$`).test(f.column));
    const [whole, taken, left] = [of(WHOLE[type]), of(TAKEN), of(LEFT)];
    if (!whole || !(taken ?? left)) continue;
    const all = part(draft, whole);
    const some =
      type === 'int' ? `faker.int(0, ${all})` : `faker.pick([0, ${all} / 4, ${all} / 2])`;
    if (taken) draft.values.set(taken, some);
    if (left) draft.values.set(left, taken ? `${all} - ${part(draft, taken)}` : some);
  }
}

/** The month and the year of one day, in the year before. */
function period(draft: Draft): void {
  const [month, year] = ['month', 'year'].map((word) =>
    columns(draft, ['int']).find((f) => endsIn(word, f.column)),
  );
  if (!month || !year) return;
  draft.first.push('const period = faker.date(today, -365, 0);');
  draft.values.set(month, 'Number(period.slice(5, 7))').set(year, 'Number(period.slice(0, 4))');
}

/** As many as `faker.timeline` gives by name. */
const NAMED = 6;

/** What was done one after the other: paid, then sent, then read. */
function steps({ first, values, told }: Draft): void {
  const done = given({ first, values, told }, /^faker\.instant\(now, -\d+, 0\)$/)
    .filter((f) => f.type === 'datetime')
    .slice(0, NAMED);
  if (done.length < 2) return;
  const [, since] = /(-\d+), 0\)$/.exec(values.get(done[0]!)!)!;
  first.push(
    `const [${done.map((f) => f.name).join(', ')}] = faker.timeline(now, ${done.length}, ${since}, 0);`,
  );
  for (const step of done) values.set(step, step.name);
  // What has not been sent has not been read.
  const open = done.filter((f) => f.optional && !isRare(f));
  if (open.length < 2) return;
  first.push(`const reached = faker.int(0, ${open.length});`);
  open.forEach((step, i) => told.set(step, `reached > ${i}`));
}

const ON = '(_(at|date|day|on|time))?';
const BEGINNING = `(begins?|began|check_?in|clock_?in|depart(ed|s|ure)?|opened|pick_?up|start(ed|s)?)${ON}`;
const ENDING = `(arriv(al|ed|es)|check_?out|clock_?out|closed|drop_?off|end(ed|s)?|finish(ed|es)?|return(ed|s)?)${ON}`;

/** What was done says who did it, when it was done. */
function deeds(draft: Draft): void {
  const { first, told } = draft;
  const dates = columns(draft, ['date', 'datetime']).filter((f) => f.optional);
  for (const at of dates) {
    const [, deed] = /^(?!last_)(.+)_(?:at|date|on)$/.exec(at.column) ?? [];
    const beside = [...draft.values.keys()].filter((f) =>
      f.type === 'boolean'
        ? [deed, `is_${deed}`].includes(f.column)
        : f.optional && f.type === 'string' && f.column === `${deed}_by`,
    );
    if (!deed || beside.length === 0) continue;
    if (!told.get(at)) {
      const done = camel(deed);
      first.push(`const ${done} = faker.boolean(${isRare(at) ? 0.1 : 0.7});`);
      told.set(at, done);
    }
    for (const f of beside)
      if (f.type === 'boolean') draft.values.set(f, told.get(at)!);
      else told.set(f, told.get(at)!);
  }
}

/** Nothing is finished before it is started, or done before its time. */
function ends(draft: Draft): void {
  const open = columns(draft, ['date', 'datetime']).filter((f) => f.optional && !draft.told.has(f));
  for (const done of open.filter((f) => f.column.startsWith('completed'))) {
    const at = draft.values.get(done)!;
    if (at.endsWith('.endsAt')) draft.told.set(done, `${at} <= now`);
  }
  const [from, to] = [BEGINNING, ENDING].map((words) => open.find((f) => endsIn(words, f.column)));
  if (!from || !to) return;
  draft.first.push('const begun = faker.boolean(0.7);');
  draft.told.set(from, 'begun').set(to, 'begun && faker.boolean(0.7)');
}

/** Gives the columns told in every row, or when they are, having changed `first` and `values`. */
export function agree(first: string[], values: Map<Column, string>): ReadonlyMap<Column, string> {
  const draft: Draft = { first, values, told: new Map() };
  const texts = [people, languages, search];
  const numbers = [ranges, products, totals, sums, wholes];
  const days = [period, steps, ends, deeds];
  for (const settle of [...texts, ...numbers, ...days]) settle(draft);
  return draft.told;
}
