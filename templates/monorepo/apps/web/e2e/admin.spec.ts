import { expect, test, type Page } from '@playwright/test';
import { openPage } from './menu';

/**
 * The administrator's first day, against the real API (started beforehand on a database that
 * `pnpm db:seed` filled: ADMIN_EMAIL and ADMIN_PASSWORD, the app's administrator, and with
 * organizations the owner of the seed's one). Names carry the run's time, so a run can repeat on
 * the same database.
 */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'e2e-admin-password';
const run = Date.now().toString(36);
const person = { name: `ريم ${run}`, email: `reem.${run}@example.com` };
// rawasi:feature organizations
const roleName = `المبيعات ${run}`;
const teamName = `الميدان ${run}`;
const invited = `sami.${run}@example.com`;
const organization = `شركة ${run}`;
// rawasi:end organizations

test.describe.configure({ mode: 'serial' });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  await page.close();
});

test('signs in and lands where the visit started', async () => {
  await page.goto('/platform/users');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('البريد الإلكتروني').fill(ADMIN_EMAIL);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'دخول' }).click();
  // Back where the visit started: every account, the administrator's among them.
  await expect(page.getByRole('heading', { level: 1, name: 'الحسابات' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: ADMIN_EMAIL })).toBeVisible();
  await openPage(page, 'الرئيسية');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('أهلًا');
});

test('stays signed in however often the page is loaded again', async () => {
  // More than sign-in allows in a minute.
  for (let i = 0; i < 12; i++) await page.reload();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('أهلًا');
});

test('finds a page from the keyboard, and keeps the dark look', async () => {
  await page.keyboard.press('ControlOrMeta+KeyK');
  await page.getByRole('combobox', { name: 'ابحث أو انتقل' }).fill('حسابات');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'الحسابات' })).toBeVisible();
  await page.getByRole('button', { name: 'المظهر' }).click();
  await page.getByRole('radio', { name: 'ليلي' }).check();
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: 'المظهر' }).click();
  await page.getByRole('radio', { name: 'فاتح' }).check();
  await page.keyboard.press('Escape');
});
// rawasi:feature organizations

test('shows the organization’s people, the administrator its owner', async () => {
  await openPage(page, 'الأشخاص', 'الفريق');
  await expect(page.getByRole('heading', { level: 1, name: 'الأشخاص' })).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: ADMIN_EMAIL })).toContainText('المالك');
});

test('makes a role in the organization that may see people', async () => {
  await openPage(page, 'الأدوار والصلاحيات', 'الفريق');
  await expect(page.getByRole('row').filter({ hasText: 'المالك' })).toContainText('كل الصلاحيات');
  await page.getByRole('button', { name: 'دور جديد' }).click();
  const form = page.getByRole('complementary', { name: 'دور جديد' });
  await form.getByLabel('اسم الدور').fill(roleName);
  await form.getByRole('checkbox', { name: 'عرض' }).first().click();
  await form.getByRole('button', { name: 'أنشئ الدور' }).click();
  await expect(page.getByRole('status')).toContainText(`أُنشئ دور ${roleName}.`);
  const row = page.getByRole('row').filter({ hasText: roleName });
  await expect(row).toContainText('صلاحية واحدة');
  await expect(row).toContainText('لا أحد يحمله');
});

test('invites someone into the organization with that role, then cancels it', async () => {
  await openPage(page, 'الأشخاص', 'الفريق');
  await page.getByRole('button', { name: 'ادعُ شخصًا' }).click();
  const form = page.getByRole('complementary', { name: 'دعوة شخص' });
  await form.getByLabel('البريد الإلكتروني').fill(invited);
  await form.getByRole('button', { name: /الدور/ }).click();
  await form.getByRole('combobox').fill(run);
  await form.getByRole('option', { name: roleName }).click();
  await form.getByRole('button', { name: 'أرسل الدعوة' }).click();
  const card = page.getByRole('region', { name: 'الدعوات' });
  await expect(card).toContainText(invited);
  await expect(card).toContainText(roleName);
  await card.getByRole('button', { name: `ألغِ دعوة ${invited}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، ألغِها' }).click();
  await expect(page.getByRole('status')).toContainText('أُلغيت الدعوة.');
});

test('makes a team and leads it', async () => {
  await openPage(page, 'الفرق', 'الفريق');
  await page.getByRole('button', { name: 'فريق جديد' }).click();
  const form = page.getByRole('complementary', { name: 'فريق جديد' });
  await form.getByLabel('اسم الفريق').fill(teamName);
  await form.getByRole('button', { name: 'أنشئ الفريق' }).click();
  await expect(page.getByRole('status')).toContainText(`أُنشئ فريق ${teamName}.`);

  const row = page.getByRole('row').filter({ hasText: teamName });
  await row.getByRole('button', { name: `أعضاء ${teamName}` }).click();
  const panel = page.getByRole('complementary', { name: `أعضاء ${teamName}` });
  await panel
    .getByRole('button', { name: /^أضف عضوًا/ })
    .first()
    .click();
  await panel.getByRole('combobox').fill(ADMIN_EMAIL.split('@')[0]!);
  await panel.getByRole('option').first().click();
  await panel.getByLabel('قائد الفريق').check();
  await panel.getByRole('button', { name: 'أضف عضوًا', exact: true }).click();
  await expect(panel.getByText('قائد', { exact: true })).toBeVisible();
  await expect(row).toContainText('عضو واحد');

  await row.getByRole('button', { name: `حذف ${teamName}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، احذف' }).click();
  await expect(page.getByRole('status')).toContainText(`حُذف فريق ${teamName}.`);
});
// rawasi:end organizations

test('adds an account for the app, finds it, and stops it', async () => {
  await openPage(page, 'الحسابات', 'إدارة التطبيق');
  await page.getByRole('button', { name: 'أضف حسابًا' }).click();
  const form = page.getByRole('complementary', { name: 'شخص جديد' });
  await form.getByLabel('الاسم').fill(person.name);
  await form.getByLabel('البريد الإلكتروني').fill(person.email);
  await form.getByLabel('كلمة المرور', { exact: true }).fill('a-long-first-password');
  await form.getByRole('button', { name: 'أضف', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(`أُضيف ${person.name}.`);

  await page.getByRole('searchbox').fill(run);
  await expect(page).toHaveURL(new RegExp(`search=${run}`));
  const row = page.getByRole('row').filter({ hasText: person.email });
  // rawasi:feature organizations
  await expect(row).toContainText('لا منشأة');
  // rawasi:end organizations
  await expect(row).toContainText('يدخل');
});
// rawasi:feature organizations

test('takes an organization on with that account as its owner, and suspends it', async () => {
  await openPage(page, 'المنشآت', 'إدارة التطبيق');
  await page.getByRole('button', { name: 'منشأة جديدة' }).click();
  const form = page.getByRole('complementary', { name: 'منشأة جديدة' });
  await form.getByLabel('اسم المنشأة').fill(organization);
  await form.getByLabel('بريد مالكها').fill(person.email);
  await form.getByRole('button', { name: 'أنشئ المنشأة' }).click();
  await expect(page.getByRole('status')).toContainText(`أُنشئت ${organization}.`);

  await page.getByRole('searchbox').fill(run);
  const row = page.getByRole('row').filter({ hasText: organization });
  await expect(row).toContainText(person.email);
  await row.getByRole('button', { name: `أوقف ${organization}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، أوقفها' }).click();
  await expect(row).toContainText('موقوفة');
});

test('deletes the role nobody holds', async () => {
  await openPage(page, 'الأدوار والصلاحيات', 'الفريق');
  await page
    .getByRole('row')
    .filter({ hasText: roleName })
    .getByRole('button', { name: `حذف ${roleName}` })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، احذف' }).click();
  await expect(page.getByRole('status')).toContainText(`حُذف دور ${roleName}.`);
});
// rawasi:end organizations
