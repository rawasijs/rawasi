// Replays a `script -T` recording in xterm.js (page.html) and saves one PNG per tenth of a second.
import fs from 'node:fs';
import { chromium } from 'playwright';

const here = import.meta.dirname;
const [ts, timing, outDir] = process.argv.slice(2);
let data = fs.readFileSync(ts);
data = data.subarray(data.indexOf(10) + 1); // the "Script started" line
const chunks = [];
let t = 0,
  at = 0;
for (const line of fs.readFileSync(timing, 'utf8').trim().split('\n')) {
  const [d, n] = line.split(' ').map(Number);
  const bytes = data.subarray(at, at + n);
  at += n;
  // Long waits shortened; a spinner turning (install, layout) six times faster.
  const spin = /[◒◐◓◑]/.test(bytes.toString('utf8'));
  t += Math.min(d, 0.9) * (spin ? 0.16 : 1);
  chunks.push({ t, bytes });
}
const fps = 10,
  end = t + 3.5;
const b = await chromium.launch();
const pg = await b.newPage({ viewport: { width: 1000, height: 760 }, deviceScaleFactor: 1 });
await pg.goto(`file://${here}/page.html`);
await pg.evaluate(() => globalThis.document.fonts.ready);
const win = await pg.$('#win');
fs.mkdirSync(outDir, { recursive: true });
let i = 0,
  frame = 0;
for (let ft = 0; ft <= end; ft += 1 / fps) {
  let buf = [];
  while (i < chunks.length && chunks[i].t <= ft) buf.push(chunks[i++].bytes);
  if (buf.length)
    await pg.evaluate((s) => globalThis.feed(s), Buffer.concat(buf).toString('base64'));
  await win.screenshot({
    path: `${outDir}/f${String(frame++).padStart(4, '0')}.png`,
    omitBackground: false,
  });
}
await b.close();
process.stdout.write(`frames ${frame}, seconds ${end.toFixed(1)}\n`);
