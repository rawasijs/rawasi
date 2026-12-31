import { readFileSync } from 'node:fs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LANGUAGE_KEY, setLanguage } from './language';

/** What `index.html` runs before the app. */
const [, script] = /<script>([\s\S]*?)<\/script>/.exec(readFileSync('index.html', 'utf8'))!;
const open = () => {
  const html = document.createElement('html');
  html.lang = 'ar';
  html.dir = 'rtl';
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the page's own script, as the page has it
  const run = new Function('document', script!) as (page: object) => void;
  run({ documentElement: html });
  return [html.lang, html.dir, html.dataset.language];
};

describe('the language of the screens', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('is Arabic until English is chosen, and the page opens in it from then on', () => {
    expect(open()).toEqual(['ar', 'rtl', undefined]);
    const reload = vi.fn();
    setLanguage('ar', reload);
    expect(reload).not.toHaveBeenCalled();
    setLanguage('en', reload);
    expect(reload).toHaveBeenCalledOnce();
    expect(localStorage.getItem(LANGUAGE_KEY)).toBe('"en"');
    expect(open()).toEqual(['en', 'ltr', 'en']);
  });
});
