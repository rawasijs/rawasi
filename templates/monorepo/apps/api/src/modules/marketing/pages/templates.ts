import type { SectionBlock, SectionData } from '@rawasi/cms';
import type { Locale, Localized } from '@rawasi/shared';

/**
 * The pages a campaign starts from, each whole in Arabic and in English, with its form. What only
 * the business knows (what it offers, for how much, when) is asked for where it goes: no price,
 * figure or promise is made up for it. **A project's own template is one more entry here.**
 */

interface Part {
  section: string;
  data: SectionData;
  ground?: SectionBlock['style']['ground'];
  /** Where links on the page jump to. */
  anchor?: string;
}

export interface PageTemplate {
  key: string;
  name: Localized;
  /** What it holds, in a line. */
  purpose: Localized;
  /** Whom it speaks to. */
  audience: Localized;
  /** The page in a language; `title` is what whoever makes it called it. */
  parts: (locale: Locale, title: string) => Part[];
}

const FORM = 'form';
const both = (ar: string, en: string): Localized => ({ ar, en });
const say = (locale: Locale) => (ar: string, en: string) => (locale === 'ar' ? ar : en);
const lines = (...all: string[]) => all.join('\n');

/** A page's last word: back up to its form. */
const closing = (locale: Locale): Part => {
  const t = say(locale);
  return {
    section: 'action',
    ground: 'brand',
    data: {
      title: t('جاهز تبدأ؟', 'Ready to start?'),
      text: t(
        'اترك اسمك وجوالك في النموذج ونتواصل معك.',
        'Leave your name and number in the form and we will get back to you.',
      ),
      button: t('إلى النموذج', 'Go to the form'),
      href: `#${FORM}`,
    },
  };
};

export const PAGE_TEMPLATES: readonly PageTemplate[] = [
  {
    key: 'service',
    name: both('خدمة أو منتج', 'A service or product'),
    purpose: both(
      'نموذج طلب في الأعلى، وما يحصل عليه العميل، وأسئلة متكررة',
      'A request form at the top, what the customer gets, and common questions',
    ),
    audience: both(
      'من يبحث عن الخدمة أو وصله إعلانها',
      'People looking for it, or sent by its advert',
    ),
    parts: (locale, title) => {
      const t = say(locale);
      return [
        {
          section: 'form',
          anchor: FORM,
          data: {
            title,
            text: t(
              'اكتب هنا في سطرين ما تقدّمه، ولمن، وما الذي يتغيّر عندهم بعده.',
              'Say in two lines what you offer, whom it is for, and what changes for them.',
            ),
            points: lines(
              t('ما الذي يشمله', 'What it includes'),
              t('كم يستغرق', 'How long it takes'),
              t('ما الذي يميّزكم', 'What sets you apart'),
            ),
            formTitle: t('اطلب الخدمة', 'Request it'),
            button: t('أرسل الطلب', 'Send the request'),
            note: t('نتواصل معك على جوالك.', 'We will call you on your number.'),
          },
        },
        {
          section: 'cards',
          data: {
            title: t('ما الذي تحصل عليه', 'What you get'),
            look: 'icons',
            items: [
              {
                icon: 'check',
                title: t('الفائدة الأولى', 'The first benefit'),
                text: t(
                  'اشرحها بجملة واحدة يفهمها أي أحد.',
                  'Say it in one line anyone understands.',
                ),
              },
              {
                icon: 'clock',
                title: t('الوقت', 'The time'),
                text: t(
                  'كم يستغرق من الطلب إلى التسليم.',
                  'How long it takes, from request to delivery.',
                ),
              },
              {
                icon: 'message',
                title: t('المتابعة', 'The follow-up'),
                text: t(
                  'كيف يتواصل معكم العميل بعد الطلب.',
                  'How customers reach you after they order.',
                ),
              },
            ],
          },
        },
        {
          section: 'questions',
          ground: 'tint',
          data: {
            title: t('أسئلة تتكرر', 'Common questions'),
            items: [
              {
                question: t('كم السعر؟', 'How much does it cost?'),
                answer: t(
                  'اكتب هنا السعر، أو كيف يُحسب.',
                  'Write the price here, or how it is worked out.',
                ),
              },
              {
                question: t('كيف أبدأ؟', 'How do I start?'),
                answer: t(
                  'اترك اسمك وجوالك في النموذج ونتواصل معك.',
                  'Leave your name and number in the form and we will get back to you.',
                ),
              },
            ],
          },
        },
        closing(locale),
      ];
    },
  },
  {
    key: 'offer',
    name: both('عرض لفترة محدودة', 'A limited-time offer'),
    purpose: both(
      'السعر قبل العرض وبعده، وعدّ تنازلي حتى آخر يوم، ونموذج حجز',
      'The price before and after, a countdown to the last day, and a form to claim it',
    ),
    audience: both('من تصلهم إعلانات العرض', 'People the offer’s adverts reach'),
    parts: (locale, title) => {
      const t = say(locale);
      return [
        {
          section: 'offer',
          data: {
            lead: t('عرض خاص', 'Special offer'),
            title,
            text: t(
              'اكتب هنا ما يشمله العرض ولمن هو، ثم أضف السعر وآخر يوم.',
              'Say here what the offer includes and whom it is for, then add the price and the last day.',
            ),
            points: lines(
              t('ما يشمله العرض', 'What it includes'),
              t('شروط الاستفادة منه', 'Its conditions'),
            ),
            button: t('احجز العرض', 'Claim the offer'),
            href: `#${FORM}`,
          },
        },
        {
          section: 'form',
          ground: 'tint',
          anchor: FORM,
          data: {
            title: t('احجز العرض الآن', 'Claim the offer now'),
            text: t(
              'اترك اسمك وجوالك ونتواصل معك لتأكيد الحجز.',
              'Leave your name and number and we will get back to you to confirm it.',
            ),
            formTitle: t('بياناتك', 'Your details'),
            button: t('احجز العرض', 'Claim the offer'),
          },
        },
        {
          section: 'questions',
          data: {
            title: t('قبل أن تحجز', 'Before you claim it'),
            items: [
              {
                question: t('إلى متى يستمر العرض؟', 'How long does the offer last?'),
                answer: t('اكتب هنا آخر يوم فيه.', 'Write its last day here.'),
              },
              {
                question: t('من يستفيد منه؟', 'Who can claim it?'),
                answer: t('اكتب هنا شروطه بوضوح.', 'Write its conditions here, plainly.'),
              },
            ],
          },
        },
      ];
    },
  },
  {
    key: 'event',
    name: both('فعالية أو لقاء', 'An event'),
    purpose: both(
      'الموعد والمكان ولمن هي، وتسجيل الحضور',
      'When, where and for whom, and a form to sign up',
    ),
    audience: both('من تدعوهم إلى الحضور', 'People you invite'),
    parts: (locale, title) => {
      const t = say(locale);
      return [
        {
          section: 'hero',
          data: {
            lead: t('ندعوك', 'You are invited'),
            title,
            text: t(
              'اكتب هنا في سطرين ما الذي سيراه من يحضر.',
              'Say in two lines what people who come will see.',
            ),
            button: t('سجّل حضورك', 'Save your place'),
            href: `#${FORM}`,
          },
        },
        {
          section: 'cards',
          data: {
            title: t('التفاصيل', 'The details'),
            look: 'icons',
            items: [
              {
                icon: 'calendar',
                title: t('متى', 'When'),
                text: t('اليوم والساعة.', 'The day and the time.'),
              },
              {
                icon: 'pin',
                title: t('أين', 'Where'),
                text: t('المكان وكيف يصلون إليه.', 'The place, and how to get there.'),
              },
              {
                icon: 'users',
                title: t('لمن', 'For whom'),
                text: t('من يستفيد من الحضور.', 'Who will gain from coming.'),
              },
            ],
          },
        },
        {
          section: 'form',
          ground: 'tint',
          anchor: FORM,
          data: {
            title: t('سجّل حضورك', 'Save your place'),
            text: t(
              'اترك اسمك وجوالك ونرسل لك التفاصيل.',
              'Leave your name and number and we will send you the details.',
            ),
            formTitle: t('بياناتك', 'Your details'),
            button: t('سجّلني', 'Sign me up'),
          },
        },
      ];
    },
  },
  {
    key: 'soon',
    name: both('قريبًا', 'Coming soon'),
    purpose: both(
      'صفحة قصيرة تجمع المهتمين قبل الافتتاح أو الإطلاق',
      'A short page that gathers who is interested before you open or launch',
    ),
    audience: both('من يريد أن يكون أول من يعرف', 'People who want to be the first to know'),
    parts: (locale, title) => {
      const t = say(locale);
      return [
        {
          section: 'form',
          anchor: FORM,
          data: {
            lead: t('قريبًا', 'Coming soon'),
            title,
            text: t(
              'اكتب هنا ما الذي سيُفتح أو يُطلق، ومتى.',
              'Say here what is about to open or launch, and when.',
            ),
            formTitle: t('كن أول من يعرف', 'Be the first to know'),
            button: t('أخبرني عند الافتتاح', 'Tell me when it opens'),
            thanks: t(
              'وصلنا اهتمامك، ونخبرك فور الافتتاح.',
              'Got it: we will tell you as soon as we open.',
            ),
          },
        },
      ];
    },
  },
  {
    key: 'qr',
    name: both('رمز QR مطبوع', 'A printed QR code'),
    purpose: both(
      'صفحة قصيرة لمن يمسح الرمز في الفرع أو المعرض: نموذج من حقلين وواتساب',
      'A short page for whoever scans the code at a branch or a fair: a two-field form and WhatsApp',
    ),
    audience: both('زوار الفرع أو المعرض', 'Visitors to a branch or a fair'),
    parts: (locale, title) => {
      const t = say(locale);
      return [
        {
          section: 'form',
          anchor: FORM,
          data: {
            lead: t('سعدنا بزيارتك', 'Glad you stopped by'),
            title,
            text: t(
              'اترك رقمك الآن ونتواصل معك بعد زيارتك.',
              'Leave your number now and we will get back to you after your visit.',
            ),
            formTitle: t('سجّل خلال نصف دقيقة', 'It takes half a minute'),
            button: t('تواصلوا معي', 'Contact me'),
          },
        },
      ];
    },
  },
  {
    key: 'blank',
    name: both('نموذج فقط', 'Just a form'),
    purpose: both('نموذج طلب، وتبني الباقي كما تريد', 'A request form: build the rest as you like'),
    audience: both('أي جمهور', 'Anyone'),
    parts: (locale, title) => {
      const t = say(locale);
      return [
        {
          section: 'form',
          anchor: FORM,
          data: {
            title,
            formTitle: t('سجّل اهتمامك', 'Register your interest'),
            button: t('أرسل', 'Send'),
          },
        },
      ];
    },
  },
];

/** A template's body in a language, as `checkBlocks` takes it. */
export const templateBlocks = (template: PageTemplate, locale: Locale, title: string) =>
  template.parts(locale, title).map(({ section, data, ground = 'plain', anchor = null }) => ({
    type: 'section' as const,
    section,
    data,
    style: { ground, anchor },
  }));
