import type { Page } from '@playwright/test';

/** Opens a page from the menu; `group` is the fold it sits in (opened when it is closed). */
export async function openPage(page: Page, name: string, group?: string) {
  const menu = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
  if (group) {
    const fold = menu.getByRole('button', { name: new RegExp(`^${group}`) });
    if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  }
  // A link may carry a count after its name (`12`, `99+`).
  await menu.getByRole('link', { name: new RegExp(`^${name}( ?\\d+\\+?)?$`) }).click();
}

/** Opens a page of «الإعدادات» by its card. */
export async function openSetting(page: Page, name: string) {
  await openPage(page, 'الإعدادات');
  await page
    .getByRole('main')
    .getByRole('link', { name: new RegExp(`^${name}`) })
    .click();
}

/** From a record's page back to its list, by the link above its name. */
export const backTo = (page: Page, list: string) =>
  page.getByRole('main').getByRole('link', { name: list, exact: true }).click();

/** What was just said, at the foot of the screen. */
export const said = (page: Page, text: string) =>
  page.getByRole('status').filter({ hasText: text });

/** A record's own page, by its name. */
export const opened = (page: Page, name: string) => page.getByRole('heading', { level: 1, name });
