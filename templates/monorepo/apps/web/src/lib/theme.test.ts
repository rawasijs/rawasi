import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const KEY = 'app.theme';
/** The module as a new visit loads it, on a device that prefers the dark or not. */
async function visit(deviceIsDark: boolean) {
  vi.resetModules();
  vi.stubGlobal('matchMedia', () => ({ matches: deviceIsDark, addEventListener: vi.fn() }));
  const theme = await import('./theme');
  theme.startTheme();
  return theme;
}
const shown = () => document.documentElement.dataset.theme;

describe('theme', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it('is light until someone chooses, whatever the device', async () => {
    await visit(true);
    expect(shown()).toBe('light');
  });

  it('keeps the choice for the next visit', async () => {
    const { setTheme } = await visit(false);
    setTheme('dark');
    expect(shown()).toBe('dark');
    delete document.documentElement.dataset.theme;
    await visit(false);
    expect(shown()).toBe('dark');
  });

  it('follows the device when asked to', async () => {
    const { setTheme } = await visit(true);
    setTheme('system');
    expect(shown()).toBe('dark');
    await visit(false);
    expect(shown()).toBe('light');
  });

  it('ignores a kept value that is no theme', async () => {
    localStorage.setItem(KEY, '"neon"');
    await visit(false);
    expect(shown()).toBe('light');
    localStorage.setItem(KEY, 'not json');
    await visit(false);
    expect(shown()).toBe('light');
  });
});
