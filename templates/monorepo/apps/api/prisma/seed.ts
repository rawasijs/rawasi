// pnpm db:seed — idempotent: run it any number of times. What every installation starts with.
// rawasi:feature accounts
// The staff role and the first administrator.
// rawasi:end accounts
// rawasi:feature organizations
// With organizations, the administrator's first organization too (named APP_NAME: a one-company
// app needs no other).
// rawasi:end organizations
// rawasi:feature places
// The countries, and the Kingdom's regions, governorates and cities (places.ts, from @rawasi/seed).
// rawasi:end places
// rawasi:feature cms
// Once, the site's first pages and menus (the CMS), so the public site shows something at once.
// rawasi:end cms
// rawasi:feature accounts
import { Logger } from '@nestjs/common';
import { hashPassword } from '@rawasi/server';
// rawasi:end accounts
import { PrismaClient } from '../src/generated/prisma';
// rawasi:feature accounts
import { PERMISSION_KEYS } from '../src/common/permissions';
// rawasi:end accounts
// rawasi:feature organizations
import { defaultOrganizationRoles, ORGANIZATION_ROLE_NAMES } from '@rawasi/nest-organizations';
import { forMember, ORGANIZATION_KEYS } from '../src/common/permissions';
// rawasi:end organizations
// rawasi:feature cms
import {
  blocksToText,
  excerptOf,
  linksOf,
  sitePathsOf,
  slugify,
  validateBlocks,
  type Block,
  type SectionData,
  type SectionStyle,
} from '@rawasi/cms';
import { searchKey } from '@rawasi/shared';
import type { Prisma } from '../src/generated/prisma';
// rawasi:end cms
// rawasi:feature places
import { seedPlaces } from './places';
// rawasi:end places
// rawasi:feature accounts

const ADMINISTRATOR = 'مدير النظام';

/** The app's own staff roles. */
const STAFF_ROLES = [
  {
    name: ADMINISTRATOR,
    description: 'كل الصلاحيات',
    permissions: [...PERMISSION_KEYS],
  },
];

/** The staff roles, and the first administrator (ADMIN_EMAIL, ADMIN_PASSWORD). */
async function seedAccounts(prisma: PrismaClient) {
  for (const role of STAFF_ROLES) {
    await prisma.role.upsert({
      where: { name: role.name },
      create: role,
      // New permission keys reach the administrator on every run.
      update: { permissions: role.permissions },
    });
  }
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !password) {
    new Logger('Seed').warn('ADMIN_EMAIL / ADMIN_PASSWORD not set: no administrator created');
    return;
  }
  const admin = await prisma.role.findUniqueOrThrow({ where: { name: ADMINISTRATOR } });
  await prisma.user.upsert({
    where: { email },
    create: {
      email,
      name: ADMINISTRATOR,
      passwordHash: await hashPassword(password),
      isAdmin: true,
      roleId: admin.id,
    },
    update: {},
  });
  // rawasi:end accounts
  // rawasi:feature organizations
  // Organizations' new features reach their owners at once (they hold every key); give them to
  // other roles in each organization's «الأدوار».
  await seedOrganization(prisma, email);
  // rawasi:end organizations
  // rawasi:feature accounts
}
// rawasi:end accounts
// rawasi:feature organizations

/** The administrator's first organization, with the roles every organization starts with. */
async function seedOrganization(prisma: PrismaClient, email: string) {
  const { id: ownerId } = await prisma.user.findUniqueOrThrow({ where: { email } });
  if (await prisma.membership.count({ where: { userId: ownerId } })) return;
  const roles = defaultOrganizationRoles(ORGANIZATION_KEYS, {
    memberKeys: forMember,
    names: ORGANIZATION_ROLE_NAMES.ar,
  }).map(({ name, permissions, isOwner, isDefault }) => ({
    name,
    permissions,
    isOwner,
    isDefault,
  }));
  await prisma.$transaction(async (tx) => {
    const organization = await tx.organization.create({
      data: { name: process.env.APP_NAME?.trim() || 'منشأتي', roles: { create: roles } },
      select: { id: true, roles: { where: { isOwner: true }, select: { id: true } } },
    });
    await tx.membership.create({
      data: { organizationId: organization.id, userId: ownerId, roleId: organization.roles[0]!.id },
    });
  });
}
// rawasi:end organizations
// rawasi:feature cms

/** A section as it is stored: checked by the rules the API checks it with. */
function section(type: string, data: SectionData, ground: SectionStyle['ground'] = 'plain'): Block {
  const { blocks, errors } = validateBlocks([
    { type: 'section', section: type, data, style: { ground } },
  ]);
  if (errors.length > 0 || !blocks[0]) throw new Error(`Seed: ${JSON.stringify(errors)}`);
  return blocks[0];
}

/** The site's first pages: published, edited from the admin afterwards. */
const PAGES: { title: string; summary: string; blocks: Block[] }[] = [
  {
    title: 'أهلًا بكم',
    summary: 'نبني حلولًا رقمية تخدم عملاءنا في المملكة العربية السعودية.',
    // Sections, as the page editor makes them: films and pictures are the project's to add.
    blocks: [
      section('action', {
        title: 'أهلًا بكم',
        accent: 'في موقعكم الجديد',
        text: 'غيّروا كل ما في هذه الصفحة من لوحة التحكم: الموقع، ثم الصفحات.',
        button: 'تواصل معنا',
        href: '/contact',
      }),
      section('cards', {
        title: 'ما نقدمه',
        look: 'icons',
        items: [
          { icon: 'star', title: 'الخدمة الأولى', text: 'اكتبوا هنا ما تقدمونه، ولمن.' },
          { icon: 'users', title: 'الخدمة الثانية', text: 'بطاقة لكل خدمة، ورتّبوها بالسحب.' },
          { icon: 'message', title: 'الخدمة الثالثة', text: 'ولكل بطاقة رابط إن أردتم.' },
        ],
      }),
      section('posts', { title: 'آخر الأخبار' }, 'tint'),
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
    searchText: searchKey(`${title} ${summary} ${blocksToText(blocks)}`),
    links: sitePathsOf(linksOf(blocks).map((link) => link.href)),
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
// rawasi:end cms

async function main() {
  const prisma = new PrismaClient();
  try {
    // What the app needs in every database (idempotent): add yours here.
    // rawasi:feature accounts
    await seedAccounts(prisma);
    // rawasi:end accounts
    // rawasi:feature places
    await seedPlaces(prisma);
    // rawasi:end places
    // rawasi:feature cms
    await seedSite(prisma);
    // rawasi:end cms
  } finally {
    await prisma.$disconnect();
  }
}

void main();
