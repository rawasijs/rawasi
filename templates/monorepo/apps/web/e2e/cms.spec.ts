import { expect, test, type Locator, type Page } from '@playwright/test';
import { opened, openPage, said } from './menu';

/**
 * The site's editor at work, against the real API (started beforehand on a database that
 * `pnpm db:seed` filled): a page built from sections, published and read back through the public
 * routes, an image uploaded, the page picked for a menu, a visitor's request sent from it read, then
 * the page taken off the site. Names carry the run's time, so a run can repeat on the same database.
 */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'e2e-admin-password';
const run = Date.now().toString(36);
const title = `خدماتنا ${run}`;
const slug = `services-${run}`;
/** The page's number, from its address once it is made. */
let pageId = '';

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

/**
 * How much of the dots under «ي» is cut off (in pixels): they hang lower than a line's own box, where
 * a text box, and a line shortened to «…», cut what is written.
 */
const cutUnder = (line: Locator) =>
  line.evaluate((el) => {
    const { font, lineHeight, overflowY } = getComputedStyle(el);
    if (overflowY === 'visible' && !(el instanceof HTMLInputElement)) return 0;
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = font;
    const m = pen.measureText('في');
    const spare = parseFloat(lineHeight) - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent;
    return m.actualBoundingBoxDescent - m.fontBoundingBoxDescent - spare / 2;
  });

/** How far the tails of a title's line would reach into the letters of the line under it (in pixels). */
const linesTouch = (title: Locator) =>
  title.evaluate((el) => {
    const { font, lineHeight } = getComputedStyle(el);
    const pen = document.createElement('canvas').getContext('2d')!;
    pen.font = font;
    const tails = pen.measureText('ح ج ع ي').actualBoundingBoxDescent;
    return tails + pen.measureText('ا ك ف ث').actualBoundingBoxAscent - parseFloat(lineHeight);
  });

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

test('builds a page from sections, publishes it, and the site serves it', async () => {
  await openPage(page, 'الصفحات', 'الموقع');
  const heading = page.getByRole('heading', { level: 1, name: 'الصفحات' });
  await expect(heading).toBeVisible();
  expect(await linesTouch(heading)).toBeLessThanOrEqual(0);
  await page.getByRole('link', { name: 'صفحة جديدة' }).click();
  const parts = page.getByRole('navigation', { name: 'أقسام الصفحة' });
  const tools = page.getByRole('complementary', { name: 'أدوات الصفحة' });
  /** One of the tools' panes; the page's own settings have tabs of their own under it. */
  const show = (pane: string) =>
    tools.getByRole('radio', { name: pane, exact: true }).first().click();
  await page.getByLabel('العنوان', { exact: true }).fill(title);
  await tools.getByLabel('العنوان في الرابط').fill(slug);

  await show('إضافة');
  await tools.getByRole('button', { name: 'أضف أسئلة شائعة' }).click();
  await tools.getByLabel('السؤال').fill('متى تفتحون؟');
  await tools.getByLabel('الجواب').fill('كل يوم من التاسعة.');
  await show('إضافة');
  await tools.getByRole('button', { name: 'أضف فقرة' }).click();
  await tools.getByLabel('النص').fill('استشارات **مالية** وإدارية.');
  await show('إضافة');
  await tools.getByRole('button', { name: 'أضف نموذج طلب' }).click();
  await tools.getByLabel('عنوان النموذج').fill('اطلب استشارة');
  // The whole window for the page, and the tools back.
  await page.getByRole('button', { name: 'عرض كامل' }).click();
  await expect(tools).toBeHidden();
  await page.keyboard.press('Escape');
  await expect(tools).toBeVisible();
  // From the keyboard: the first part under the second.
  await show('الأقسام');
  const handle = parts.getByRole('button', { name: /^رتّب/ }).first();
  await handle.press('Space');
  await expect(page.getByText(/في المكان 1/)).toBeAttached();
  // The list is measured a moment after the row is picked up.
  await expect(async () => {
    await handle.press('ArrowDown');
    await expect(page.getByText(/في المكان 2/)).toBeAttached({ timeout: 500 });
  }).toPass();
  await handle.press('Space');
  await expect(parts.getByRole('listitem').first()).toContainText('فقرة');
  // Whole to the dots of its letters: «في», never «فى».
  expect(await cutUnder(page.getByLabel('العنوان', { exact: true }))).toBeLessThanOrEqual(0);
  expect(await cutUnder(parts.getByText('فقرة', { exact: true }))).toBeLessThanOrEqual(0);

  await page.getByRole('button', { name: 'أنشئ المسودة' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'أُنشئت المسودة.' })).toBeVisible();
  await expect(page).toHaveURL(/\/cms\/pages\/[0-9a-f-]{36}$/);
  pageId = page.url().split('/').at(-1)!;

  // A draft is nobody's but the team's.
  expect((await page.request.get(`/api/v1/site/pages/${slug}`)).status()).toBe(404);
  await page.getByRole('button', { name: 'انشر', exact: true }).click();
  await expect(page.getByRole('status').filter({ hasText: 'نُشرت.' })).toBeVisible();
  const live = await page.request.get(`/api/v1/site/pages/${slug}`);
  expect(live.status()).toBe(200);
  expect(await live.json()).toMatchObject({
    title,
    blocks: [
      { type: 'paragraph', text: 'استشارات **مالية** وإدارية.' },
      { type: 'section', section: 'questions', data: { items: [{ question: 'متى تفتحون؟' }] } },
      { type: 'section', section: 'form', data: { formTitle: 'اطلب استشارة', asks: 'short' } },
    ],
  });

  // A change is kept with the version before it.
  await page.getByLabel('العنوان', { exact: true }).fill(`${title} المحدّثة`);
  await page.getByRole('button', { name: 'احفظ في الموقع' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'حُفظت التغييرات.' })).toBeVisible();
  await show('الصفحة');
  await show('النشر');
  await expect(page.getByRole('region', { name: 'النسخ السابقة' })).toContainText(title);
  await page.getByRole('button', { name: 'رجوع إلى القائمة' }).click();
  await expect(heading).toBeVisible();
});

test('gives the site its colour, and the admin wears it', async () => {
  await openPage(page, 'الهوية', 'الموقع');
  const colour = page.getByLabel('لون الهوية', { exact: true });
  const before = await colour.inputValue();
  const next = before === '#be123c' ? '#0369a1' : '#be123c';
  await colour.fill(next);
  await page.getByRole('button', { name: 'احفظ الهوية' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'حُفظت الهوية' })).toBeVisible();
  await expect(page.locator('html')).toHaveCSS('--color-brand', next);
  const site = (await (await page.request.get('/api/v1/site')).json()) as {
    look: { brand: string };
  };
  expect(site.look.brand).toBe(next);
  await colour.fill(before);
  await page.getByRole('button', { name: 'احفظ الهوية' }).click();
  await expect(page.getByRole('button', { name: 'احفظ الهوية' })).toBeDisabled();
  await page.getByRole('main').getByRole('button', { name: 'الإعدادات', exact: true }).click();
  await expect(opened(page, 'الإعدادات')).toBeVisible();
});

test('uploads an image to the media library', async () => {
  await openPage(page, 'الوسائط', 'الموقع');
  await page.getByLabel('ارفع ملفات').setInputFiles({
    name: `cover-${run}.png`,
    mimeType: 'image/png',
    buffer: png(1200, 630),
  });
  await expect(said(page, 'رُفع ملف واحد.')).toBeVisible();
  await page.getByRole('link', { name: `افتح cover-${run}.png` }).click();
  await expect(opened(page, `cover-${run}.png`)).toBeVisible();
  await expect(page.getByRole('region', { name: 'عن هذا السجل' })).toContainText('1200×630');
});

/** The links of the site's header, as a visitor gets them. */
async function headerLinks(): Promise<string[]> {
  const site = (await (await page.request.get('/api/v1/site')).json()) as {
    menus: { header: { href: string }[] };
  };
  return site.menus.header.map((link) => link.href);
}

test('adds the page to the header menu, picked by its name', async () => {
  await openPage(page, 'القوائم', 'الموقع');
  await page.getByRole('button', { name: 'أضف رابطًا', exact: true }).click();
  const picker = page.getByRole('dialog');
  await picker.getByLabel('ابحث باسم الصفحة أو المقالة').fill(run);
  await picker.getByRole('option', { name: new RegExp(title) }).click();
  // Its words are the page's until they are changed.
  const link = page.getByRole('group', { name: /^الرابط \d+$/ }).last();
  await expect(link.getByLabel('النص', { exact: true })).toHaveValue(`${title} المحدّثة`);
  await link.getByLabel('النص', { exact: true }).fill(title);
  await page.getByRole('button', { name: 'احفظ', exact: true }).click();
  await expect(said(page, 'حُفظت القوائم')).toBeVisible();
  expect(await headerLinks()).toContain(`/${slug}`);
});

test('reads a request a visitor sent from the page, and says which page', async () => {
  const sent = await page.request.post('/api/v1/site/messages', {
    data: { name: `زائر ${run}`, mobile: '0551234567', body: 'أود حجز موعد للاستشارة.', pageId },
  });
  expect(sent.status()).toBe(202);
  await openPage(page, 'رسائل الموقع');
  const list = page.getByRole('table');
  const row = list.getByRole('row').filter({ hasText: `زائر ${run}` });
  await expect(row).toContainText(`من صفحة «${title} المحدّثة»`);
  await row.getByRole('link', { name: `زائر ${run}` }).click();
  await expect(page.getByRole('region', { name: 'نص الرسالة' })).toContainText(
    'أود حجز موعد للاستشارة.',
  );
  // Opening it reads it.
  await expect(page.getByRole('button', { name: 'علّمها جديدة' })).toBeVisible();
});
// rawasi:feature follow-ups

test('takes the request to go back to today, and finishes with it from the list', async () => {
  const card = page.getByRole('region', { name: 'المتابعة' });
  await card.getByRole('button', { name: 'أتابعها أنا' }).click();
  await expect(card.getByRole('button', { name: 'أتابعها أنا' })).toHaveCount(0);
  await card.getByRole('button', { name: 'اليوم' }).click();
  await expect(card.getByRole('button', { name: 'اليوم' })).toHaveAttribute('aria-pressed', 'true');
  const story = page.getByRole('region', { name: 'الملاحظات وما جرى' });
  await story.getByLabel('أضف ملاحظة').fill('اتصلت، والموعد المناسب مساءً.');
  await story.getByRole('button', { name: 'أضف ملاحظة' }).click();
  await expect(story.getByRole('listitem').first()).toContainText('والموعد المناسب مساءً');

  await openPage(page, 'المتابعات');
  await page.getByRole('main').getByRole('button', { name: 'متابعاتي' }).click();
  const row = page
    .getByRole('table')
    .getByRole('row')
    .filter({ hasText: `زائر ${run}` });
  await expect(row).toContainText('اليوم');
  await row.getByRole('button', { name: `تمت متابعة زائر ${run}` }).click();
  await expect(said(page, 'تمت متابعة')).toBeVisible();
  await expect(row).toHaveCount(0);
  // Pressed by mistake: it waits again, for the same day.
  await said(page, 'تمت متابعة').getByRole('button', { name: 'تراجع' }).click();
  await expect(row).toContainText('اليوم');
});
// rawasi:end follow-ups

test('says what leads to a page before it is hidden, and the menu hides its link', async () => {
  await openPage(page, 'الصفحات', 'الموقع');
  await page.getByRole('main').getByRole('searchbox', { name: 'بحث' }).fill(run);
  await page.getByRole('link', { name: `${title} المحدّثة`, exact: true }).click();
  const tools = page.getByRole('complementary', { name: 'أدوات الصفحة' });
  await tools.getByRole('radio', { name: 'الصفحة', exact: true }).first().click();
  await tools.getByRole('radio', { name: 'النشر' }).click();
  await tools.getByRole('button', { name: 'أرشفها' }).click();
  const asked = page.getByRole('dialog');
  await expect(asked).toContainText('رابط واحد يقود إليها');
  await expect(asked).toContainText('القائمة العلوية');
  await asked.getByRole('button', { name: 'نعم، أرشفها' }).click();
  await expect(said(page, 'أُرشفت.')).toBeVisible();
  expect(await headerLinks()).not.toContain(`/${slug}`);
  await page.getByRole('button', { name: 'رجوع إلى القائمة' }).click();
  await expect(opened(page, 'الصفحات')).toBeVisible();
});
