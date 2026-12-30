import { describe, expect, it } from 'vitest';
import { check, sameTitle, shared, type CheckContext, type Draft } from '../common/checks';
import { onlyLinks, readDraft } from '../common/draft';
import { figuresIn, unknownFigures } from '../common/figures';
import { readFeed, readPage, wordsIn } from '../common/markup';
import { dayDue, nextAt } from '../common/plan';
import { urlKey } from '../ideas';

describe('figures', () => {
  it('knows a figure however it is written', () => {
    const facts = 'الرسوم 20 ألف ريال، ومعدل 6.5، ومدة العقد ثلاث سنوات، من 15,000 إلى 18.500';
    const says = (text: string) => unknownFigures(text, facts);
    expect(says('الرسوم ٢٠٬٠٠٠ ريال وبمعدل 6.5 والمدة 3 سنوات')).toEqual([]);
    expect(says('من 15 ألف إلى 18,500')).toEqual([]);
    expect(says('الرسوم 25,000 ريال')).toEqual(['25,000']);
    expect(says('المدة أربع سنوات')).toEqual(['اربع']);
    expect(says('تبدأ من خمسة آلاف دولار')).toEqual(['خمسه الاف']);
    expect(says('بمعدل 7')).toEqual(['7']);
  });

  it('leaves what only counts, and codes', () => {
    expect(unknownFigures('أهم 5 نصائح، والخطوة 2، ومستوى B2، وعشر أفكار', '')).toEqual([]);
    expect(unknownFigures('أهم 40 مدينة', '')).toEqual(['40']);
    expect(figuresIn('15-20 ألف').map((f) => f.value)).toEqual([15_000, 20_000]);
  });
});

const paragraph = (text: string) => ({ type: 'paragraph' as const, text });
const LONG = Array.from(
  { length: 60 },
  (_, i) => `كلمة${String.fromCharCode(1575 + (i % 20))} رأي`,
);
const draft = (over: Partial<Draft> = {}): Draft => ({
  title: 'كيف تختار موعد التوصيل بخطوات واضحة',
  summary: 'ما تنظر إليه قبل أن تختار.',
  seoTitle: 'اختيار موعد التوصيل: دليل سهل لكل بيت',
  seoDescription: 'وصف '.repeat(24).trim(),
  tags: [],
  blocks: [paragraph(`${LONG.join(' ')} [التوصيل](/delivery)`)],
  ...over,
});
const context = (over: Partial<CheckContext> = {}): CheckContext => ({
  least: 50,
  facts: '',
  source: null,
  existing: [],
  never: [],
  linkable: true,
  seo: { siteName: 'أكمي', titlePattern: null, hasImage: true, translated: true },
  ...over,
});
const codes = (d: Draft, c = context()) => check(d, c).map((i) => i.code);

describe('checks', () => {
  it('passes an article that keeps every rule', () => {
    expect(codes(draft())).toEqual([]);
  });

  it('says each thing that is wrong, and which', () => {
    expect(codes(draft(), context({ least: 500 }))).toEqual(['TOO_SHORT']);
    expect(codes(draft({ blocks: [paragraph(LONG.join(' '))] }))).toEqual(['NO_LINKS']);
    expect(
      codes(draft({ seoTitle: 'قصير', title: 'قصير', seoDescription: '', summary: '' })),
    ).toEqual(['WEAK_SEO']);
    const priced = draft({ summary: 'الرسوم 9,000 ريال' });
    expect(check(priced, context())).toEqual([{ code: 'FIGURES_UNKNOWN', detail: '9,000' }]);
    expect(check(priced, context({ facts: '9000' }))).toEqual([]);
  });

  it('finds words never to be written, with what is joined to them', () => {
    const said = draft({ summary: 'نقدم لك الضمان الكامل وموعدًا مضمونًا' });
    const never = ['ضمان', 'مضمون', 'رخيص', 'وصول فوري'];
    expect(check(said, context({ never }))).toEqual([
      { code: 'FORBIDDEN_WORDS', detail: 'ضمان، مضمون' },
    ]);
  });

  it('knows an article it has, and a source copied', () => {
    const body = LONG.join(' ');
    const twin = { title: 'عنوان بعيد تمامًا عن ذاك', searchText: body };
    expect(check(draft(), context({ existing: [twin] }))).toEqual([
      { code: 'TOO_SIMILAR', detail: twin.title },
    ]);
    expect(codes(draft(), context({ source: `مقدمة ${body} خاتمة` }))).toEqual(['COPIED_SOURCE']);
    expect(codes(draft(), context({ source: 'نص آخر عن الموضوع نفسه بكلمات أخرى' }))).toEqual([]);
    expect(sameTitle('التوصيل في جدة: دليلك الكامل', 'دليلك الكامل: التوصيل في جدة')).toBe(true);
    expect(sameTitle('التوصيل في جدة', 'التوصيل في الدمام')).toBe(false);
    expect(shared('', 'أي شيء', 5)).toBe(0);
  });
});

describe('a draft as it is handed over', () => {
  const o = { allowed: new Set(['/delivery']), siteUrl: 'https://site.example/' };

  it('keeps the links it was given, and makes any other plain words', () => {
    const read = (text: string) => onlyLinks(text, o.allowed, o.siteUrl);
    expect(read('[التوصيل](/delivery)')).toBe('[التوصيل](/delivery)');
    expect(read('[هنا](https://site.example/delivery)')).toBe('[هنا](/delivery)');
    expect(read('[اربح](https://spam.example) و[صفحة](/hidden)')).toBe('اربح وصفحة');
    expect(read('زر https://spam.example/x الآن')).toBe('زر  الآن');
    const arabic = encodeURI('/blog/الشحن');
    const either = (text: string) => onlyLinks(text, new Set([arabic]), o.siteUrl);
    expect(either('[أ](/blog/الشحن)')).toBe(`[أ](${arabic})`);
    expect(either(`[أ](${arabic})`)).toBe(`[أ](${arabic})`);
    expect(read('![صورة](https://spam.example/a.png)')).toBe('صورة');
  });

  it('keeps the parts that are right, and nothing that is no part of an article', () => {
    const got = readDraft(
      {
        title: ' **عنوان** ',
        body: [
          { type: 'heading', text: 'أول' },
          { type: 'paragraph', text: 'نص\u0000' },
          { type: 'list', ordered: true, items: ['أ', '', 3] },
          { type: 'faq', questions: [{ question: 'س؟', answer: 'ج' }, { question: 'بلا جواب' }] },
          { type: 'image', mediaId: 'x' },
          { type: 'section', section: 'film' },
          'x',
        ],
      },
      o,
    )!;
    expect(got.valid).toBe(true);
    expect(got.draft).toMatchObject({ title: 'عنوان', tags: [], seoTitle: '' });
    expect(got.draft.blocks).toEqual([
      { type: 'heading', level: 2, text: 'أول' },
      { type: 'paragraph', text: 'نص' },
      { type: 'list', style: 'number', items: ['أ'] },
      { type: 'faq', items: [{ question: 'س؟', answer: 'ج' }] },
    ]);
    const long = {
      title: 'x',
      body: [{ type: 'heading', text: 'ا'.repeat(400) }, paragraph('نص')],
    };
    expect(readDraft(long, o)).toMatchObject({
      valid: false,
      draft: { blocks: [paragraph('نص')] },
    });
    expect(readDraft({ title: 'x', body: 'no' }, o)).toBeNull();
    expect(readDraft({ body: [paragraph('نص')] }, o)).toBeNull();
  });
});

describe('the plan’s days', () => {
  // Friday 25 December 2026, 9:30 in Riyadh.
  const now = new Date('2026-12-25T06:30:00Z');

  it('writes on its days, from its hour in Riyadh', () => {
    expect(dayDue({ days: [5], hour: 9 }, now)).toBe('2026-12-25');
    expect(dayDue({ days: [5], hour: 10 }, now)).toBeNull();
    expect(dayDue({ days: [0, 1], hour: 0 }, now)).toBeNull();
    // Past midnight in Riyadh, still the day before in UTC.
    expect(dayDue({ days: [6], hour: 0 }, new Date('2026-12-25T21:30:00Z'))).toBe('2026-12-26');
  });

  it('says when it writes next', () => {
    const at = (days: number[], hour: number, done = false) =>
      nextAt({ days, hour }, now, done)?.toISOString() ?? null;
    expect(at([5], 14)).toBe('2026-12-25T11:00:00.000Z');
    expect(at([5], 9)).toBe('2026-12-25T07:00:00.000Z');
    expect(at([5], 9, true)).toBe('2027-01-01T06:00:00.000Z');
    expect(at([0], 9)).toBe('2026-12-27T06:00:00.000Z');
    expect(at([], 9)).toBeNull();
  });
});

describe('pages and feeds', () => {
  it('reads a page’s own words, and none of what stands around them', () => {
    const page = readPage(
      `<!doctype html><title>عنوان &amp; آخر</title><script>var a = "<p>لا</p>";</script>
       <nav><a href="/a">القائمة الرئيسية للموقع كله هنا</a></nav>
       <main><p>الأولى 3 < 5 &#1571;</p><p>الثانية ${'نص '.repeat(100)}</p></main><!-- سر -->`,
      'https://news.example/x',
    );
    expect(page.title).toBe('عنوان & آخر');
    expect(page.text).toContain('الأولى 3 < 5 أ\nالثانية');
    expect(page.text).not.toMatch(/القائمة|سر|var/);
    expect(page.links).toEqual([]);
  });

  it('finds the articles a page lists: of its own site, by titles', () => {
    const { links, prose } = readPage(
      `<div><a href="/news/1#top">افتتاح فرع جديد للتوصيل في المدينة</a><a href="/about">من نحن</a>
       <a href="https://other.example/2">مقال طويل العنوان في موقع آخر بعيد</a>
       <a href="javascript:alert(1)">عنوان طويل يبدو أنه مقال حقيقي</a></div>`,
      'https://news.example/',
    );
    expect(links).toEqual([
      { url: 'https://news.example/news/1', title: 'افتتاح فرع جديد للتوصيل في المدينة' },
    ]);
    expect(prose).toBe(0);
  });

  it('reads RSS and Atom, and says what is neither', () => {
    const rss = `<?xml version="1.0"?><rss><channel><title>الموقع</title>
      <item><title><![CDATA[خبر & <b>أول</b>]]></title><link>https://n.example/1</link>
        <pubDate>Thu, 24 Dec 2026 08:00:00 GMT</pubDate>
        <description>&lt;p&gt;ملخص&lt;/p&gt;</description></item>
      <item><title>بلا رابط</title></item></channel></rss>`;
    expect(readFeed(rss)).toEqual([
      {
        title: 'خبر & أول',
        url: 'https://n.example/1',
        text: 'ملخص',
        at: new Date('2026-12-24T08:00:00Z'),
      },
    ]);
    const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>One</title>
      <link rel="self" href="https://n.example/self"/><link href="https://n.example/2"/>
      <updated>nonsense</updated><summary>S</summary></entry></feed>`;
    expect(readFeed(atom)).toEqual([
      { title: 'One', url: 'https://n.example/2', text: 'S', at: null },
    ]);
    expect(readFeed('<html><body>rss</body></html>')).toBeNull();
    expect(wordsIn('<p>a</p><p>b')).toBe('a\nb');
  });

  it('is quick on a broken file', () => {
    const started = performance.now();
    for (const junk of ['<script>', '<!--', '<p <', '<a href="', '<![CDATA[', '&#', '<nav>'])
      readPage(junk.repeat(200_000), 'https://n.example/');
    expect(performance.now() - started).toBeLessThan(5000);
  });

  it('knows an address however it was shared', () => {
    const key = urlKey('https://n.example/a?id=2');
    expect(urlKey('https://n.example/a/?utm_source=x&id=2#top')).toBe(key);
    expect(urlKey('https://n.example/a?id=3')).not.toBe(key);
    // Whatever its length, it fits the index that keeps an idea from being written twice.
    expect(urlKey(`https://n.example/${'a'.repeat(900)}`).length).toBeLessThan(100);
  });
});
