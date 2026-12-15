import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { writeAll } from '../write';

describe('writeAll', () => {
  const dirs: string[] = [];
  afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
  const project = () => {
    // Inside this package, so Prettier resolves from the project as it would in a real one.
    const d = mkdtempSync(join(resolve(__dirname, '../..'), '.write-test-'));
    dirs.push(d);
    writeFileSync(join(d, 'package.json'), '{}');
    return d;
  };

  it('formats TypeScript with the project’s Prettier and writes every file', async () => {
    const d = project();
    writeFileSync(join(d, '.prettierrc.json'), JSON.stringify({ singleQuote: true }));
    await writeAll(d, { 'src/a.ts': 'const a = "x"', 'b.sql': 'SELECT 1;' });
    expect(readFileSync(join(d, 'src/a.ts'), 'utf8')).toBe("const a = 'x';\n");
    expect(readFileSync(join(d, 'b.sql'), 'utf8')).toBe('SELECT 1;');
  });

  it('writes nothing when one file cannot be formatted', async () => {
    const d = project();
    await expect(
      writeAll(d, { 'src/ok.ts': 'export const ok = 1;', 'src/broken.ts': 'export const = ;' }),
    ).rejects.toThrow();
    expect(existsSync(join(d, 'src'))).toBe(false);
  });
});
