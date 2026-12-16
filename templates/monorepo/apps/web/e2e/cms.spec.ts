import { expect, test, type Page } from '@playwright/test';

/**
 * The site's editor at work, against the real API (started beforehand on a database that
 * `pnpm db:seed` filled): a page written in blocks, published and read back through the public
 * routes, an image uploaded, a menu changed, a visitor's message read. Names carry the run's
 * time, so a run can repeat on the same database.
 */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'e2e-admin-password';
const run = Date.now().toString(36);
const title = `خدماتنا ${run}`;
const slug = `services-${run}`;

/** The first bytes of a PNG: enough for the API's type and size checks. */
function png(width: number, height: number): Buffer {
  const b = Buffer.alloc(33);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b, 0);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'ascii');
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b;
}

test.describe.configure({ mode: 'serial' });

let page: Page;
test.beforeAll(async ({ browser }) => {
  page = await browser.newPage();
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill(ADMIN_EMAIL);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(ADMIN_PASSWORD);
  await page.getByRole('button', { name: 'دخول' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('أهلًا');
});
test.afterAll(async () => {
  await page.close();
});

test('writes a page in blocks, publishes it, and the site serves it', async () => {
  await page.getByRole('link', { name: 'الصفحات' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'الصفحات' })).toBeVisible();
  await page.getByRole('link', { name: 'صفحة جديدة' }).click();
  await page.getByLabel('العنوان', { exact: true }).fill(title);
  await page.getByLabel('العنوان في الرابط').fill(slug);
  await page.getByRole('button', { name: '+ عنوان' }).click();
  await page.getByRole('listitem', { name: 'القسم 1: عنوان' }).getByLabel('النص').fill('ما نقدمه');
  await page.getByRole('button', { name: '+ فقرة' }).click();
  await page
    .getByRole('listitem', { name: 'القسم 2: فقرة' })
    .getByLabel('النص')
    .fill('استشارات **مالية** وإدارية.');
  await page.getByRole('button', { name: 'أنشئ المسودة' }).click();
  await expect(page.getByRole('status')).toContainText('أُنشئت المسودة.');
  await expect(page).toHaveURL(/\/cms\/pages\/[0-9a-f-]{36}$/);

  // A draft is nobody's but the team's.
  expect((await page.request.get(`/api/v1/site/pages/${slug}`)).status()).toBe(404);
  await page.getByRole('button', { name: 'انشر الآن' }).click();
  await expect(page.getByRole('status')).toContainText('نُشرت.');
  const live = await page.request.get(`/api/v1/site/pages/${slug}`);
  expect(live.status()).toBe(200);
  expect(await live.json()).toMatchObject({
    title,
    blocks: [
      { type: 'heading', level: 2, text: 'ما نقدمه' },
      { type: 'paragraph', text: 'استشارات **مالية** وإدارية.' },
    ],
  });

  // A change is kept with the version before it.
  await page.getByLabel('العنوان', { exact: true }).fill(`${title} المحدّثة`);
  await page.getByRole('button', { name: 'احفظ' }).click();
  await expect(page.getByRole('status')).toContainText('حُفظت التغييرات.');
  await expect(page.getByRole('region', { name: 'النسخ السابقة' })).toContainText(title);
});

test('uploads an image to the media library', async () => {
  await page.getByRole('link', { name: 'الوسائط' }).click();
  await page.getByLabel('ارفع ملفات').setInputFiles({
    name: `cover-${run}.png`,
    mimeType: 'image/png',
    buffer: png(1200, 630),
  });
  await expect(page.getByRole('status')).toContainText('رُفع ملف واحد.');
  await page.getByRole('button', { name: `افتح cover-${run}.png` }).click();
  await expect(page.getByRole('complementary', { name: 'تفاصيل الملف' })).toContainText('1200×630');
});

test('adds the page to the header menu', async () => {
  await page.getByRole('link', { name: 'القوائم' }).click();
  await page.getByRole('button', { name: 'أضف رابطًا', exact: true }).click();
  const items = page.getByRole('group', { name: /^الرابط \d+$/ });
  const last = items.last();
  await last.getByLabel('النص', { exact: true }).fill(title);
  await last.getByLabel('الرابط', { exact: true }).fill(`/${slug}`);
  await page.getByRole('button', { name: 'احفظ القائمة' }).click();
  await expect(page.getByRole('status')).toContainText('حُفظت القائمة.');
  const site = await page.request.get('/api/v1/site');
  expect(await site.text()).toContain(`/${slug}`);
});

test('reads a message a visitor sent from the site', async () => {
  const sent = await page.request.post('/api/v1/site/messages', {
    data: { name: `زائر ${run}`, mobile: '0551234567', body: 'أود حجز موعد للاستشارة.' },
  });
  expect(sent.status()).toBe(202);
  await page.getByRole('link', { name: 'الرسائل' }).click();
  await page.getByRole('button', { name: `افتح رسالة زائر ${run}` }).click();
  await expect(page.getByRole('complementary')).toContainText('أود حجز موعد للاستشارة.');
  await expect(page.getByRole('button', { name: 'علّمها جديدة' })).toBeVisible();
});
