import { expect, test, type Page } from '@playwright/test';

/**
 * The administrator's first day, against the real API (started beforehand on a database that
 * `pnpm db:seed` filled: ADMIN_EMAIL and ADMIN_PASSWORD). Names carry the run's time, so a run
 * can repeat on the same database.
 */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'e2e-admin-password';
const run = Date.now().toString(36);
const roleName = `المبيعات ${run}`;
const person = { name: `ريم ${run}`, email: `reem.${run}@example.com` };

test.describe.configure({ mode: 'serial' });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
});
test.afterAll(async () => {
  await page.close();
});

test('signs in and lands on the home page', async () => {
  await page.goto('/users');
  await expect(page).toHaveURL(/\/login$/);
  await page.getByLabel('البريد الإلكتروني').fill(ADMIN_EMAIL);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'دخول' }).click();
  // Back where the visit started.
  await expect(page.getByRole('heading', { level: 1, name: 'الأشخاص' })).toBeVisible();
  await page.getByRole('link', { name: 'الرئيسية' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('أهلًا');
});

test('creates a role that may see people', async () => {
  await page.getByRole('link', { name: 'الأدوار والصلاحيات' }).click();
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

test('adds a person with that role, finds them, and stops them', async () => {
  await page.getByRole('link', { name: 'الأشخاص' }).click();
  await page.getByRole('button', { name: 'أضف شخصًا' }).click();
  const form = page.getByRole('complementary', { name: 'شخص جديد' });
  await form.getByLabel('الاسم').fill(person.name);
  await form.getByLabel('البريد الإلكتروني').fill(person.email);
  await form.getByLabel('كلمة المرور', { exact: true }).fill('a-long-first-password');
  await form.getByRole('button', { name: /الدور/ }).click();
  await form.getByRole('combobox').fill(run);
  await form.getByRole('option', { name: roleName }).click();
  await form.getByRole('button', { name: 'أضف', exact: true }).click();
  await expect(page.getByRole('status')).toContainText(`أُضيف ${person.name}.`);

  await page.getByRole('searchbox').fill(run);
  await expect(page).toHaveURL(new RegExp(`search=${run}`));
  const row = page.getByRole('row').filter({ hasText: person.email });
  await expect(row).toContainText(roleName);
  await expect(row).toContainText('يدخل');

  await row.getByRole('button', { name: `تعديل ${person.name}` }).click();
  const edit = page.getByRole('complementary', { name: `تعديل ${person.name}` });
  await edit.getByRole('checkbox', { name: /يستطيع الدخول/ }).click();
  await edit.getByRole('button', { name: 'احفظ' }).click();
  await expect(row).toContainText('موقوف');
});

test('cannot delete a role someone holds, then deletes the person and the role', async () => {
  await page.getByRole('link', { name: 'الأدوار والصلاحيات' }).click();
  const roleRow = page.getByRole('row').filter({ hasText: roleName });
  await expect(roleRow).toContainText('يحمله شخص واحد');
  await roleRow.getByRole('button', { name: `حذف ${roleName}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، احذف' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('يحمله أشخاص');
  await page.getByRole('dialog').getByRole('button', { name: 'إلغاء' }).click();

  await page.getByRole('link', { name: 'الأشخاص' }).click();
  await page.getByRole('searchbox').fill(run);
  const row = page.getByRole('row').filter({ hasText: person.email });
  await row.getByRole('button', { name: `حذف ${person.name}` }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، احذف' }).click();
  await expect(page.getByRole('status')).toContainText(`حُذف ${person.name}.`);
  await expect(row).toHaveCount(0);

  await page.getByRole('link', { name: 'الأدوار والصلاحيات' }).click();
  await page
    .getByRole('row')
    .filter({ hasText: roleName })
    .getByRole('button', { name: `حذف ${roleName}` })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'نعم، احذف' }).click();
  await expect(page.getByRole('status')).toContainText(`حُذف دور ${roleName}.`);
});
