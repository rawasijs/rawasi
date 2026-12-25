import { slugify, type Block } from '@rawasi/cms';
import { ArabicFaker } from '@rawasi/seed';
import { addCivilDays } from '@rawasi/shared';
import { asJson, checkBlocks, derivedOf } from '../../src/modules/cms/common/content';
import type { Demo } from './index';
import { EDITORS } from './people';

const NEWS = 'الأخبار';
const ARTICLES = 'المقالات';
const OFFERS = 'العروض';

const h2 = (text: string): Block => ({ type: 'heading', level: 2, text });
const p = (text: string): Block => ({ type: 'paragraph', text });
const bullets = (...items: string[]): Block => ({ type: 'list', style: 'bullet', items });
const steps = (...items: string[]): Block => ({ type: 'list', style: 'number', items });

interface Post {
  title: string;
  category: string;
  /** Days from now: after it, the post is scheduled; none, a draft. */
  day: number | null;
  summary: string;
  tags: string[];
  featured?: boolean;
  blocks: Block[];
}

const POSTS: Post[] = [
  {
    title: 'افتتحنا فرعنا الجديد في الدمام',
    category: NEWS,
    day: -4,
    summary: 'فرع يخدم عملاءنا في المنطقة الشرقية، بمعرض أكبر وفريق كامل.',
    tags: ['الفروع', 'المنطقة الشرقية'],
    featured: true,
    blocks: [
      p(
        'استقبل فرعنا الجديد في الدمام أول عملائه هذا الأسبوع. يضم الفرع معرضًا أوسع، وقسمًا لخدمة ما بعد البيع، ومستودعًا يختصر مدة التوصيل إلى مدن المنطقة الشرقية.',
      ),
      h2('ما الذي تجده في الفرع'),
      bullets(
        'معرض لكل المنتجات، تجرّبها قبل الشراء',
        'استلام الطلبات في اليوم نفسه',
        'فريق صيانة متخصص',
        'مواقف مجانية للزوار',
      ),
      p('ندعوكم إلى زيارتنا، وفريقنا جاهز للإجابة عن أسئلتكم.'),
    ],
  },
  {
    title: 'كيف تختار المورد المناسب لمنشأتك',
    category: ARTICLES,
    day: -16,
    summary: 'السعر أول ما يُنظر إليه، لكنه ليس أهم ما يحدد نجاح التعامل.',
    tags: ['المشتريات', 'الموردون'],
    featured: true,
    blocks: [
      p('هذه أسئلة تستحق أن تُطرح قبل توقيع العقد، ورقمان يستحقان المتابعة بعده.'),
      h2('قبل التعاقد'),
      steps(
        'اطلب عينة، وجرّبها في ظروف العمل الفعلية.',
        'اسأل عن مدة التوريد في المواسم، لا في الأيام العادية.',
        'تأكد من أن سياسة الاستبدال مكتوبة في العقد.',
        'تحدث مع عميلين تعاملا معه أكثر من سنة.',
      ),
      h2('بعد التعاقد'),
      p(
        'راجع أداء المورد كل ثلاثة أشهر: نسبة الطلبات التي وصلت في موعدها، وعدد القطع المرتجعة. يكفي هذان الرقمان لتعرف متى تعيد التفاوض، ومتى تبحث عن بديل.',
      ),
      { type: 'quote', text: 'المورد الجيد يخبرك بالتأخير قبل أن تسأله عنه.' },
    ],
  },
  {
    title: 'خمس خطوات لتنظيم المستودع',
    category: ARTICLES,
    day: -31,
    summary: 'المستودع المرتب يوفر وقت البحث، ويقلل أخطاء الطلبات، ويكشف ما يتراكم دون حاجة.',
    tags: ['المستودعات'],
    blocks: [
      steps(
        'قسّم المستودع إلى مناطق، ولكل منطقة رمز.',
        'ضع الأصناف الأكثر طلبًا قرب منطقة التجهيز.',
        'اكتب الرمز نفسه على الرف وفي النظام.',
        'اجرد قسمًا واحدًا كل أسبوع، بدل جرد كامل كل سنة.',
        'راجع الأصناف التي لم تتحرك منذ ستة أشهر.',
      ),
      p('ابدأ بخطوة واحدة هذا الأسبوع، وستظهر نتيجتها قبل أن تنتقل إلى التالية.'),
    ],
  },
  {
    title: 'عرض التأسيس للمنشآت الجديدة',
    category: OFFERS,
    day: -40,
    summary: 'باقة تجمع ما تحتاجه المنشأة في شهورها الأولى، بسعر أقل.',
    tags: ['العروض', 'المنشآت الناشئة'],
    blocks: [
      p('تبدأ مشروعك؟ جهّزنا باقة واحدة لمكتبك الأول، بسعر أقل من شراء كل قطعة وحدها.'),
      h2('ماذا تشمل الباقة'),
      bullets('ثلاثة مكاتب وثلاثة كراسٍ', 'طابعة ليزر وحبر إضافي', 'التوصيل والتركيب داخل المدينة'),
      { type: 'button', label: 'اطلب الباقة', href: '/contact' },
    ],
  },
  {
    title: 'ما الذي تحتاجه الفاتورة الضريبية',
    category: ARTICLES,
    day: -58,
    summary: 'بيانات يراجعها فريقك قبل إصدار كل فاتورة.',
    tags: ['الفواتير', 'ضريبة القيمة المضافة'],
    blocks: [
      bullets(
        'اسم البائع وعنوانه ورقمه الضريبي',
        'رقم متسلسل وتاريخ الإصدار',
        'وصف السلعة أو الخدمة، وكميتها وسعرها',
        'نسبة الضريبة ومبلغها، والإجمالي شاملًا الضريبة',
      ),
      p('هذه معلومات عامة، والمرجع دائمًا ما تنشره هيئة الزكاة والضريبة والجمارك.'),
    ],
  },
  {
    title: 'أسئلة يكررها عملاؤنا',
    category: ARTICLES,
    day: -75,
    summary: 'التوصيل والاسترجاع والفواتير: إجابات قصيرة.',
    tags: ['خدمة العملاء'],
    blocks: [
      {
        type: 'faq',
        items: [
          {
            question: 'كم تستغرق مدة التوصيل؟',
            answer: 'من يومين إلى خمسة أيام عمل، حسب المدينة.',
          },
          {
            question: 'هل يمكن استرجاع المنتج؟',
            answer: 'نعم، خلال سبعة أيام من استلامه، بحالته الأصلية ومع الفاتورة.',
          },
          {
            question: 'هل تصدرون فاتورة ضريبية؟',
            answer: 'نعم، تصل الفاتورة إلى بريدكم فور الدفع.',
          },
        ],
      },
    ],
  },
  {
    title: 'كيف تكتب وصفًا يبيع المنتج',
    category: ARTICLES,
    day: -96,
    summary: 'يقرأ العميل الوصف ليجيب عن سؤال واحد: هل يناسبني هذا المنتج؟',
    tags: ['التسويق', 'المتاجر'],
    blocks: [
      h2('ابدأ بالفائدة'),
      p('بدل «قماش مقاوم للماء»، اكتب «يبقى جافًا تحت المطر». المواصفة تأتي بعد الفائدة، لا قبلها.'),
      h2('اذكر القياسات'),
      p(
        'كثيرًا ما يُسترجع المنتج لأنه أكبر أو أصغر مما توقعه العميل. الطول والعرض والوزن تغني عن مكالمة.',
      ),
    ],
  },
  {
    title: 'مواعيد جديدة لخدمة العملاء',
    category: NEWS,
    day: -120,
    summary: 'نرد على اتصالاتكم ورسائلكم من السبت إلى الخميس.',
    tags: ['خدمة العملاء'],
    blocks: [
      p(
        'أصبح فريق خدمة العملاء متاحًا من السبت إلى الخميس، من التاسعة صباحًا حتى التاسعة مساءً. ونرد على رسائل الموقع خلال يوم عمل واحد.',
      ),
    ],
  },
  {
    title: 'نشارك في المعرض السنوي',
    category: NEWS,
    day: 12,
    summary: 'موعدنا معكم في جناحنا، مع منتجات تُعرض لأول مرة.',
    tags: ['المعارض'],
    blocks: [p('نستقبلكم في جناحنا طوال أيام المعرض، ونعرض فيه منتجات هذا الموسم لأول مرة.')],
  },
  {
    title: 'دليل الموظف الجديد',
    category: ARTICLES,
    day: null,
    summary: '',
    tags: ['الموارد البشرية'],
    blocks: [
      h2('الأسبوع الأول'),
      bullets('التعريف بالفريق', 'تسليم الأجهزة والحسابات', 'جولة في مقر العمل'),
    ],
  },
];

/** What people write in the site's contact form. */
const MESSAGES: readonly (readonly [subject: string, body: string])[] = [
  [
    'استفسار عن الأسعار',
    'السلام عليكم، أرغب في معرفة أسعار الكميات للمنشآت، وهل يوجد خصم للطلبات الكبيرة؟',
  ],
  ['طلب عرض سعر', 'نحتاج إلى عرض سعر لتأثيث مكتب من ست غرف. متى يمكنكم زيارة الموقع؟'],
  ['موعد التوصيل', 'طلبت قبل أسبوع ولم يصلني موعد التوصيل حتى الآن. أرجو الإفادة.'],
  ['فاتورة ضريبية', 'أرجو إرسال الفاتورة الضريبية باسم المنشأة، لا باسمي الشخصي.'],
  ['طلب صيانة', 'توقف الجهاز عن العمل بعد شهر من الشراء، وأحتاج إلى موعد صيانة قريب.'],
  ['فرصة عمل', 'أرغب في معرفة الوظائف المتاحة لديكم، وكيف أرسل سيرتي الذاتية.'],
  ['شراكة تجارية', 'لدينا متجر ونرغب في توزيع منتجاتكم في منطقتنا. مع من نتواصل؟'],
  ['شكر وتقدير', 'أشكر فريق التركيب على سرعته وحسن تعامله. تجربة ممتازة.'],
  ['اقتراح', 'أقترح إضافة خيار الاستلام من الفرع عند إتمام الطلب.'],
  ['استرجاع منتج', 'المقاس غير مناسب وأرغب في استرجاعه، وهو في عبوته الأصلية.'],
  ['زيارة المعرض', 'هل تستقبلون الزوار يوم السبت؟ وهل يلزم موعد مسبق؟'],
  ['تعديل الطلب', 'أرغب في تغيير عنوان التوصيل قبل شحن الطلب.'],
];

/** Ninety days of visits before today, a little more each week. */
function visitsBefore(today: string) {
  const faker = new ArabicFaker('visits');
  return faker.times(90, (i) => {
    const visits = Math.round((100 - i * 0.6) * (0.75 + faker.next() * 0.5));
    return {
      day: new Date(`${addCivilDays(today, -i - 1)}T00:00:00Z`),
      visits,
      views: Math.round(visits * (1.8 + faker.next())),
    };
  });
}

/** The blog's posts, published, scheduled and drafted, its visits, and what visitors wrote. */
export async function fillSite({ prisma, now, today }: Demo): Promise<void> {
  const faker = new ArabicFaker('site');
  const names = [NEWS, ARTICLES, OFFERS];
  await prisma.cmsCategory.createMany({
    data: names.map((name) => ({ name, slug: slugify(name), locale: 'ar' })),
    skipDuplicates: true,
  });
  const categories = await prisma.cmsCategory.findMany({
    where: { locale: 'ar', slug: { in: names.map((name) => slugify(name)) } },
    select: { id: true, slug: true },
  });
  const author = await prisma.user.findFirst({
    where: { role: { name: EDITORS } },
    orderBy: { email: 'asc' },
    select: { id: true },
  });
  await prisma.cmsPost.createMany({
    data: POSTS.map(({ title, category, day, summary, tags, featured = false, blocks }) => ({
      locale: 'ar',
      title,
      slug: slugify(title),
      summary: summary || null,
      blocks: asJson(checkBlocks(blocks)),
      ...derivedOf(title, summary, blocks, tags),
      tags,
      featured,
      status: day === null ? ('draft' as const) : ('published' as const),
      publishedAt: day === null ? null : faker.instant(now, day, day + 0.3),
      categoryId: categories.find((c) => c.slug === slugify(category))?.id ?? null,
      authorId: author?.id ?? null,
      updatedById: author?.id ?? null,
    })),
    skipDuplicates: true,
  });

  // The days before the site was first opened: what was counted since is its own.
  const before = new Date(`${today}T00:00:00Z`);
  if (!(await prisma.cmsVisit.count({ where: { day: { lt: before } } })))
    await prisma.cmsVisit.createMany({ data: visitsBefore(today) });

  // Nothing tells one message from another: only where nobody has written yet.
  if (await prisma.cmsMessage.count()) return;
  await prisma.cmsMessage.createMany({
    data: MESSAGES.map(([subject, body], i) => {
      const { name, email, mobile } = faker.person();
      const createdAt = faker.instant(now, -2 * i - 1, -2 * i);
      return {
        name,
        email,
        mobile: faker.maybe(() => mobile),
        subject,
        body,
        createdAt,
        // The last three are new.
        readAt: i < 3 ? null : faker.instant(createdAt, 0, 1),
      };
    }),
  });
}
