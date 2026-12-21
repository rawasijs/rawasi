// pnpm brand '#0f766e': the project's colour, for the web app, the site and the phone.
import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';
import { URL } from 'node:url';
import { colorFiles } from '../src/palette.ts';

const brand = process.argv.slice(2).find((a) => a !== '--');
if (!brand || !/^#[0-9a-f]{6}$/i.test(brand)) {
  process.stderr.write("Give the brand's colour as hex, in quotes: pnpm brand '#0f766e'\n");
  process.exit(1);
}
const root = new URL('../', import.meta.url);
for (const [file, text] of Object.entries(colorFiles(brand))) {
  const path = new URL(file, root);
  let out = text;
  // The fonts are the project's: kept as they are.
  if (file === 'theme.css')
    for (const font of ['sans', 'display']) {
      const mine = new RegExp(`--font-${font}:[^;]+;`).exec(readFileSync(path, 'utf8'))?.[0];
      if (mine) out = out.replace(new RegExp(`--font-${font}:[^;]+;`), () => mine);
    }
  writeFileSync(path, out);
  process.stdout.write(`${file}\n`);
}
