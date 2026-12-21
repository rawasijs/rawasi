import type { Page } from '@playwright/test';

/** Opens a page from the menu; `group` is the fold it sits in (opened when it is closed). */
export async function openPage(page: Page, name: string, group?: string) {
  const menu = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
  if (group) {
    const fold = menu.getByRole('button', { name: new RegExp(`^${group}`) });
    if ((await fold.getAttribute('aria-expanded')) === 'false') await fold.click();
  }
  // A link may carry a count after its name.
  await menu.getByRole('link', { name: new RegExp(`^${name}( ?\\d+)?$`) }).click();
}
