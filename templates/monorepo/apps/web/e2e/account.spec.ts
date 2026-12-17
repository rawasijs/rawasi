import { createHmac } from 'node:crypto';
import { expect, test, type Browser, type Page } from '@playwright/test';

/**
 * A person's own account against the real API: two-step sign-in with an authenticator app (with
 * organizations, and joining one from an invitation email: Mailpit, MAILPIT_URL, the API sending
 * to its SMTP).
 */
const ADMIN_EMAIL = process.env.ADMIN_EMAIL ?? 'admin@example.com';
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD ?? 'e2e-admin-password';
// rawasi:feature organizations
const MAILPIT = process.env.MAILPIT_URL;
// rawasi:end organizations
const run = Date.now().toString(36);

/** What an authenticator app shows for a base32 secret (RFC 6238, SHA-1, 6 digits, 30 s). */
function totp(secret: string, ahead = 0): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  for (const c of secret.replace(/=+$/, ''))
    bits += alphabet.indexOf(c).toString(2).padStart(5, '0');
  const key = Buffer.from(bits.match(/.{8}/g)!.map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000) + ahead));
  const mac = createHmac('sha1', key).update(counter).digest();
  const at = mac[mac.length - 1]! & 0xf;
  return ((mac.readUInt32BE(at) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('البريد الإلكتروني').fill(email);
  await page.getByLabel('كلمة المرور', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'دخول' }).click();
}

/** A fresh browser (its own storage): another person, on another device. */
const newPerson = async (browser: Browser) => (await browser.newContext()).newPage();

// One administrator, signed in once: sign-in allows ten tries a minute from one address.
test.describe.configure({ mode: 'serial' });
let admin: Page;
test.beforeAll(async ({ browser }) => {
  admin = await newPerson(browser);
  await signIn(admin, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(admin.getByRole('heading', { level: 1 })).toContainText('أهلًا');
});
test.afterAll(async () => {
  await admin.close();
});

test('a person turns two-step sign-in on, then signs in with the code', async ({ browser }) => {
  const person = {
    name: `هند ${run}`,
    email: `hind.${run}@example.com`,
    password: 'hind-first-password',
  };
  // An account of the app, with no role: its own account pages are its.
  await admin.getByRole('link', { name: 'الحسابات', exact: true }).click();
  await admin.getByRole('button', { name: 'أضف حسابًا' }).click();
  const form = admin.getByRole('complementary', { name: 'شخص جديد' });
  await form.getByLabel('الاسم').fill(person.name);
  await form.getByLabel('البريد الإلكتروني').fill(person.email);
  await form.getByLabel('كلمة المرور', { exact: true }).fill(person.password);
  await form.getByRole('button', { name: 'أضف', exact: true }).click();
  await expect(admin.getByRole('status')).toContainText(`أُضيف ${person.name}.`);

  const me = await newPerson(browser);
  await signIn(me, person.email, person.password);
  await me.getByRole('link', { name: new RegExp(`حسابي: ${person.name}`) }).click();
  await expect(me.getByRole('heading', { level: 1, name: 'حسابي' })).toBeVisible();
  const card = me.getByRole('region', { name: 'التحقق بخطوتين' });
  await card.getByRole('button', { name: 'فعّل التحقق بخطوتين' }).click();
  await expect(card.getByRole('img')).toBeVisible();
  const secret = (await card.locator('code').textContent())!.trim();
  await card.getByLabel('الرمز من التطبيق').fill(totp(secret));
  await card.getByRole('button', { name: 'فعّل', exact: true }).click();
  await expect(
    card.getByRole('list', { name: 'رموزك الاحتياطية' }).getByRole('listitem'),
  ).toHaveCount(10);
  await card.getByRole('button', { name: 'حفظتها' }).click();
  await expect(card).toContainText('مفعّل');

  // Signed out, then in again: the password, then a code (a later one: each works once).
  await me.getByRole('button', { name: 'تسجيل الخروج' }).click();
  await signIn(me, person.email, person.password);
  await me.getByLabel('رمز التحقق').fill(totp(secret, 1));
  await me.getByRole('button', { name: 'تحقّق وادخل' }).click();
  await expect(me.getByRole('link', { name: new RegExp(`حسابي: ${person.name}`) })).toBeVisible();

  // The administrator's own devices: this browser is one of them.
  await admin.getByRole('link', { name: /حسابي/ }).click();
  await expect(admin.getByRole('region', { name: 'الأجهزة' })).toContainText('هذا الجهاز');
});

// rawasi:feature organizations

test('an owner invites someone into the organization, who joins from the email', async ({
  browser,
}) => {
  test.skip(!MAILPIT, 'needs Mailpit (MAILPIT_URL) and the API sending to its SMTP');
  const email = `nada.${run}@example.com`;
  await admin.getByRole('link', { name: 'الأشخاص', exact: true }).click();
  await admin.getByRole('button', { name: 'ادعُ شخصًا' }).click();
  const form = admin.getByRole('complementary', { name: 'دعوة شخص' });
  await form.getByLabel('البريد الإلكتروني').fill(email);
  await form.getByRole('button', { name: 'أرسل الدعوة' }).click();
  await expect(admin.getByRole('status')).toContainText(`أُرسلت الدعوة إلى ${email}.`);
  await expect(admin.getByRole('region', { name: 'الدعوات' })).toContainText(email);

  // The email, as Mailpit received it over SMTP.
  let link = '';
  await expect(async () => {
    const found = (await (
      await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)
    ).json()) as { messages: { ID: string }[] };
    const message = (await (
      await fetch(`${MAILPIT}/api/v1/message/${found.messages[0]!.ID}`)
    ).json()) as { Text: string };
    link = /https?:\/\/\S+\/invite#\S+/.exec(message.Text)![0];
  }).toPass({ timeout: 10_000 });

  const guest = await newPerson(browser);
  const url = new URL(link);
  await guest.goto(url.pathname + url.hash);
  await expect(guest.getByText(email)).toBeVisible();
  await guest.getByLabel('اسمك').fill(`ندى ${run}`);
  await guest.getByLabel('كلمة المرور', { exact: true }).fill('nada-own-password');
  await guest.getByRole('button', { name: 'انضم' }).click();
  await expect(guest.getByRole('heading', { level: 1 })).toContainText(`أهلًا، ندى ${run}`);
});
// rawasi:end organizations
