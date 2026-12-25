import { randomUUID } from 'node:crypto';
import { slugify, type SectionBlock } from '@rawasi/cms';
import {
  CAMPAIGN_LINKS,
  campaignKey,
  campaignWord,
  channelOf,
  type CampaignLinkKey,
  type MarketingChannel,
} from '@rawasi/marketing';
import { ArabicFaker } from '@rawasi/seed';
import { addCivilDays } from '@rawasi/shared';
import type { Prisma } from '../../src/generated/prisma';
import { asJson, checkBlocks, derivedOf } from '../../src/modules/cms/common/content';
import { dayAt } from '../../src/modules/marketing/common/days';
import type { Demo } from './index';
import { EDITORS } from './people';

/** Days of visits before today: the report has a month, and the month before to compare it with. */
const DAYS = 62;

interface Advert {
  place: CampaignLinkKey;
  /** On a usual day. */
  visits: number;
  /** Of a hundred visitors, how many ask. */
  asks: number;
  /** What it cost in a month, in halalas; none for what was shared by hand. */
  spent?: number;
}
interface Campaign {
  title: string;
  campaign: string;
  audience: string;
  /** Days from now its page went public; null for one still being written. */
  day: number | null;
  blocks: ReturnType<typeof section>[];
  adverts: Advert[];
  /** What people write in its form, where they write anything. */
  notes: string[];
}

/** A section as it is sent to be saved: `checkBlocks` fills in the rest of its style. */
const section = (
  name: string,
  data: SectionBlock['data'],
  style: { ground?: SectionBlock['style']['ground']; anchor?: string } = {},
) => ({ type: 'section' as const, section: name, data, style });

const CAMPAIGNS: Campaign[] = [
  {
    title: 'خصم الافتتاح في فرع الدمام',
    campaign: 'افتتاح الدمام',
    audience: 'سكان الدمام والخبر والظهران',
    day: -26,
    blocks: [
      section('offer', {
        lead: 'عرض الافتتاح',
        title: 'خصم الافتتاح في فرع الدمام',
        text: 'خصم على كل ما في المعرض، والتوصيل والتركيب علينا داخل الدمام والخبر والظهران.',
        points: 'توصيل وتركيب في اليوم التالي\nضمان سنتين على كل الأجهزة\nاستبدال خلال 14 يومًا',
        price: 'خصم 20%',
        button: 'احجز خصمك',
        href: '#form',
      }),
      section(
        'form',
        {
          title: 'احجز خصمك الآن',
          text: 'اترك اسمك وجوالك، ونرسل لك رمز الخصم وموقع الفرع.',
          formTitle: 'بياناتك',
          button: 'احجز الخصم',
          note: 'نتواصل معك في أوقات العمل.',
        },
        { ground: 'tint', anchor: 'form' },
      ),
      section('questions', {
        title: 'قبل أن تحجز',
        items: [
          { question: 'هل يشمل الخصم كل المنتجات؟', answer: 'نعم، كل ما هو معروض في الفرع.' },
          {
            question: 'هل أستطيع الشراء دون زيارة الفرع؟',
            answer: 'نعم، يساعدك الفريق على الطلب بالهاتف ويصلك إلى البيت.',
          },
        ],
      }),
    ],
    adverts: [
      { place: 'snapchat', visits: 24, asks: 3.4, spent: 640_000 },
      { place: 'instagram', visits: 15, asks: 4.2, spent: 455_000 },
      { place: 'whatsapp', visits: 4, asks: 9 },
    ],
    notes: ['متى أقدر أستلم الطلب؟', 'هل الخصم على المكيفات أيضًا؟', 'أحتاج عرض سعر لبيت كامل.'],
  },
  {
    title: 'صيانة أجهزة منزلك مرة في السنة',
    campaign: 'الصيانة السنوية',
    audience: 'من يبحث عن صيانة لأجهزة بيته',
    day: -48,
    blocks: [
      section(
        'form',
        {
          title: 'صيانة أجهزة منزلك مرة في السنة',
          text: 'فني معتمد يفحص المكيفات والغسالة والثلاجة في زيارة واحدة، ويكتب لك تقريرًا بحالتها.',
          points: 'فحص وتنظيف في الزيارة نفسها\nسعر واحد لكل أجهزة البيت\nموعد يناسبك خلال أسبوع',
          formTitle: 'اطلب زيارة',
          button: 'اطلب موعدًا',
          note: 'نتصل بك لتأكيد الموعد.',
        },
        { anchor: 'form' },
      ),
      section('cards', {
        title: 'كيف تتم الزيارة',
        look: 'icons',
        items: [
          { icon: 'calendar', title: 'تختار الموعد', text: 'صباحًا أو مساءً، حتى يوم السبت.' },
          { icon: 'check', title: 'نفحص وننظّف', text: 'كل جهاز في البيت، من ساعة إلى ساعتين.' },
          { icon: 'message', title: 'يصلك التقرير', text: 'على واتساب، بما يحتاج إصلاحًا وتكلفته.' },
        ],
      }),
    ],
    adverts: [
      { place: 'google', visits: 11, asks: 6.5, spent: 380_000 },
      { place: 'x', visits: 6, asks: 1.6, spent: 120_000 },
    ],
    notes: ['عندي ثلاثة مكيفات شباك.', 'أفضّل موعدًا بعد العصر.'],
  },
  {
    title: 'يوم مفتوح في المعرض',
    campaign: 'اليوم المفتوح',
    audience: 'العائلات في الرياض',
    day: null,
    blocks: [
      section(
        'form',
        {
          title: 'يوم مفتوح في المعرض',
          text: 'جرّب الأجهزة بنفسك، واسأل المهندسين، وللأطفال ركن خاص.',
          formTitle: 'سجّل حضورك',
          button: 'سجّلني',
        },
        { anchor: 'form' },
      ),
    ],
    adverts: [],
    notes: [],
  },
];

/** Who reaches the site by themselves, on a usual day. */
const BY_THEMSELVES: [MarketingChannel, number][] = [
  ['google', 19],
  ['direct', 12],
  ['referral', 3],
];

/** Campaigns that ran: their pages, who came and who asked, day by day, and what each cost. */
export async function fillMarketing({ prisma, now, today }: Demo): Promise<void> {
  const slugs = CAMPAIGNS.map((c) => slugify(c.title));
  // Counted day by day: another run on another day must not count them again.
  if (await prisma.cmsPage.count({ where: { locale: 'ar', slug: { in: slugs } } })) return;
  const faker = new ArabicFaker('marketing');
  const editor = await prisma.user.findFirst({
    where: { role: { name: EDITORS } },
    orderBy: { email: 'asc' },
    select: { id: true },
  });
  const visits: Prisma.MarketingVisitCreateManyInput[] = [];
  const messages: Prisma.CmsMessageCreateManyInput[] = [];
  const conversions: Prisma.MarketingConversionCreateManyInput[] = [];
  /** A day like the others, give or take; quieter on Fridays. */
  const about = (usual: number, day: string) =>
    Math.round(usual * (dayAt(day).getUTCDay() === 5 ? 0.6 : 1) * (0.7 + faker.next() * 0.6));

  for (const { title, campaign, audience, day, adverts, notes, ...written } of CAMPAIGNS) {
    const blocks = checkBlocks(written.blocks);
    const { excerpt, searchText, links } = derivedOf(title, null, blocks);
    const publishedAt = day === null ? null : faker.instant(now, day, day + 0.2);
    const page = await prisma.cmsPage.create({
      data: {
        locale: 'ar',
        title,
        slug: slugify(title),
        blocks: asJson(blocks),
        excerpt,
        searchText,
        links,
        frame: 'minimal',
        noindex: true,
        status: publishedAt ? 'published' : 'draft',
        publishedAt,
        updatedById: editor?.id ?? null,
        marketing: { create: { campaign, audience } },
      },
      select: { id: true },
    });
    const key = campaignKey(campaign);
    for (const { place, visits: usual, asks, spent } of adverts) {
      const { source, medium } = CAMPAIGN_LINKS[place];
      const channel = channelOf({ source, medium });
      const since = Math.min(DAYS, -(day ?? 0));
      let clicks = 0;
      // Today is left out: it is not over.
      for (let ago = since; ago > 0; ago--) {
        const on = addCivilDays(today, -ago);
        const seen = about(usual, on);
        clicks += seen;
        visits.push({
          day: dayAt(on),
          page: page.id,
          channel,
          campaign: key,
          started: seen,
          visits: seen,
          contacts: faker.times(seen, () => faker.boolean(asks / 200)).filter(Boolean).length,
        });
        const asked = faker.times(seen, () => faker.boolean(asks / 100)).filter(Boolean).length;
        for (let i = 0; i < asked; i++) {
          const id = randomUUID();
          const { name, mobile } = faker.person();
          // From nine in the morning in Riyadh, and before the day is over.
          const createdAt = faker.instant(new Date(`${on}T09:00:00+03:00`), 0, 0.55);
          messages.push({
            id,
            name,
            mobile,
            body: faker.boolean(0.35) ? faker.pick(notes) : '',
            pageId: page.id,
            createdAt,
            readAt: faker.instant(createdAt, 0.01, 0.4),
          });
          conversions.push({
            event: 'lead',
            entityType: 'cms-messages',
            entityId: id,
            messageId: id,
            pageId: page.id,
            channel,
            campaign: key,
            utmSource: source,
            utmMedium: medium,
            utmCampaign: campaignWord(campaign),
            landingPath: `/${slugify(title)}`,
            day: dayAt(on),
            happenedAt: createdAt,
          });
        }
      }
      if (spent && since > 0)
        await prisma.marketingSpend.create({
          data: {
            channel,
            campaign,
            startsOn: dayAt(addCivilDays(today, -since)),
            endsOn: dayAt(addCivilDays(today, -1)),
            amount: Math.round((spent * since) / 30),
            clicks: Math.round(clicks * 1.08),
            impressions: clicks * faker.int(38, 70),
          },
        });
    }
  }

  for (let ago = DAYS; ago > 0; ago--) {
    const on = addCivilDays(today, -ago);
    for (const [channel, usual] of BY_THEMSELVES) {
      const seen = about(usual, on);
      visits.push({
        day: dayAt(on),
        channel,
        started: seen,
        visits: seen,
        contacts: faker.boolean(0.3) ? 1 : 0,
      });
    }
  }
  await prisma.marketingVisit.createMany({ data: visits, skipDuplicates: true });
  await prisma.cmsMessage.createMany({ data: messages });
  await prisma.marketingConversion.createMany({ data: conversions });
}
