// pnpm db:seed — idempotent: run it any number of times.
// Creates the roles every installation starts with, the first administrator and, once, the site's
// first pages and menus (the CMS), so the public site shows something from the start.
import { Logger } from '@nestjs/common';
import { blocksToText, excerptOf, slugify, type Block } from '@rawasi/cms';
import { hashPassword } from '@rawasi/server';
import { normalizeArabic } from '@rawasi/shared';
import type { Prisma } from '../src/generated/prisma';
import { PrismaClient } from '../src/generated/prisma';
import { PERMISSION_KEYS } from '../src/common/permissions';

const ROLES = [
  {
    name: 'Administrator',
    description: 'Everything',
    permissions: [...PERMISSION_KEYS],
    isDefault: false,
  },
  {
    name: 'Viewer',
    description: 'Sees everything; changes nothing but their own subscription',
    permissions: [...PERMISSION_KEYS.filter((k) => k.endsWith(':view')), 'subscriptions:update'],
    isDefault: true,
  },
];

/** The site's first pages: published, edited from the admin afterwards. */
const PAGES: { title: string; summary: string; blocks: Block[] }[] = [
  {
    title: 'أهلًا بكم',
    summary: 'نبني حلولًا رقمية تخدم عملاءنا في المملكة العربية السعودية.',
    blocks: [
      { type: 'heading', level: 2, text: 'ما نقدمه' },
      {
        type: 'paragraph',
        text: 'هذه صفحتكم الرئيسية: غيّروا نصها وصورها من **لوحة التحكم ← الموقع ← الصفحات**.',
      },
      { type: 'button', label: 'تواصل معنا', href: '/contact' },
    ],
  },
  {
    title: 'من نحن',
    summary: 'قصتنا، ورؤيتنا، وما نقدمه.',
    blocks: [
      { type: 'heading', level: 2, text: 'قصتنا' },
      { type: 'paragraph', text: 'اكتبوا هنا قصة جهتكم: متى بدأت، ولمن تعمل، وما يميزها.' },
      { type: 'heading', level: 2, text: 'قيمنا' },
      { type: 'list', style: 'bullet', items: ['الأمانة', 'الإتقان', 'خدمة العميل أولًا'] },
    ],
  },
  {
    title: 'سياسة الخصوصية',
    summary: 'كيف نجمع بياناتكم ونستخدمها ونحميها.',
    blocks: [
      {
        type: 'paragraph',
        text: 'هذه صفحة مبدئية: اكتبوا فيها سياسة الخصوصية الخاصة بكم قبل إطلاق الموقع.',
      },
    ],
  },
];

/** The site's settings, its first pages, a post and its menus: only on a site never set up. */
async function seedSite(prisma: PrismaClient) {
  if (await prisma.cmsSettings.findUnique({ where: { id: 'site' } })) return;
  const now = new Date();
  const derived = (title: string, summary: string, blocks: Block[]) => ({
    blocks: blocks as unknown as Prisma.InputJsonValue,
    excerpt: summary || excerptOf(blocks),
    searchText: normalizeArabic(`${title} ${summary} ${blocksToText(blocks)}`, {
      dropArticle: false,
    }),
    status: 'published' as const,
    publishedAt: now,
  });
  const pages = [];
  for (const p of PAGES) {
    const slug = p === PAGES[0] ? 'home' : slugify(p.title);
    pages.push(
      await prisma.cmsPage.upsert({
        where: { locale_slug: { locale: 'ar', slug } },
        create: {
          locale: 'ar',
          slug,
          title: p.title,
          summary: p.summary,
          ...derived(p.title, p.summary, p.blocks),
        },
        update: {},
      }),
    );
  }
  const news = await prisma.cmsCategory.upsert({
    where: { locale_slug: { locale: 'ar', slug: 'الأخبار' } },
    create: { locale: 'ar', slug: 'الأخبار', name: 'الأخبار' },
    update: {},
  });
  const welcome: Block[] = [
    {
      type: 'paragraph',
      text: 'هذه أول مقالة في مدونتكم. اكتبوا الأخبار والمقالات من لوحة التحكم.',
    },
  ];
  await prisma.cmsPost.upsert({
    where: { locale_slug: { locale: 'ar', slug: 'أهلا-بكم' } },
    create: {
      locale: 'ar',
      slug: 'أهلا-بكم',
      title: 'أهلًا بكم في موقعنا الجديد',
      categoryId: news.id,
      readingMinutes: 1,
      ...derived('أهلًا بكم في موقعنا الجديد', '', welcome),
    },
    update: {},
  });
  const path = (slug: string) => `/${slug}`;
  const header = [
    { label: 'الرئيسية', href: '/' },
    { label: 'من نحن', href: path(pages[1]!.slug) },
    { label: 'المدونة', href: '/blog' },
    { label: 'تواصل معنا', href: '/contact' },
  ];
  const footer = [{ label: 'سياسة الخصوصية', href: path(pages[2]!.slug) }];
  for (const [key, items] of [
    ['header', header],
    ['footer', footer],
  ] as const)
    await prisma.cmsMenu.upsert({
      where: { key_locale: { key, locale: 'ar' } },
      create: { key, locale: 'ar', items },
      update: {},
    });
  await prisma.cmsSettings.create({
    data: {
      id: 'site',
      name: { ar: process.env.APP_NAME?.trim() || 'التطبيق' },
      tagline: { ar: 'أساس ثابت لأعمالكم' },
      homePageId: pages[0]!.id,
    },
  });
}

async function main() {
  const prisma = new PrismaClient();
  try {
    for (const role of ROLES) {
      await prisma.role.upsert({
        where: { name: role.name },
        create: role,
        // New permission keys reach the administrator on every run; other roles keep their edits.
        update: role.name === 'Administrator' ? { permissions: role.permissions } : {},
      });
    }
    await seedSite(prisma);
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email || !password) {
      new Logger('Seed').warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: no administrator created');
      return;
    }
    const admin = await prisma.role.findUniqueOrThrow({ where: { name: 'Administrator' } });
    await prisma.user.upsert({
      where: { email },
      create: {
        email,
        name: 'Administrator',
        passwordHash: await hashPassword(password),
        isAdmin: true,
        roleId: admin.id,
      },
      update: {},
    });
  } finally {
    await prisma.$disconnect();
  }
}

void main();
