import { createServer, type Server } from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { escapeHtml, html, raw } from '../escape';
import { PdfRenderer } from '../renderer';

describe('escaping', () => {
  it('escapes values placed into HTML', () => {
    expect(escapeHtml(`<img src=x onerror="a">&'`)).toBe(
      '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;',
    );
    expect(escapeHtml(null)).toBe('');
  });
  it('escapes interpolations but keeps raw markup and lists', () => {
    const rows = ['<b>', 'ok'].map((x) => raw(`<li>${escapeHtml(x)}</li>`));
    // prettier-ignore
    const out = html`<p>${'<script>'}</p><ul>${rows}</ul>${raw('<hr>')}`;
    expect(out).toBe('<p>&lt;script&gt;</p><ul><li>&lt;b&gt;</li><li>ok</li></ul><hr>');
  });
});

// A real Chromium: set PDF_CHROMIUM_PATH (CI sets it to the runner's Chrome).
const executablePath = process.env.PDF_CHROMIUM_PATH ?? '/opt/pw-browsers/chromium';

describe('PdfRenderer', () => {
  let renderer: PdfRenderer;
  let server: Server;
  let hits = 0;
  let port = 0;

  beforeAll(async () => {
    renderer = new PdfRenderer({ executablePath, args: ['--no-sandbox'] });
    server = createServer((_req, res) => {
      hits++;
      res.end('x');
    });
    await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
    port = (server.address() as { port: number }).port;
  });
  afterAll(async () => {
    await renderer.close();
    await new Promise((r) => server.close(r));
  });

  it('renders Arabic HTML to a PDF', async () => {
    const pdf = await renderer.render('<html dir="rtl"><body><h1>فاتورة</h1></body></html>');
    expect(Buffer.from(pdf.subarray(0, 5)).toString()).toBe('%PDF-');
    expect(pdf.byteLength).toBeGreaterThan(500);
  }, 60_000);

  it('blocks network requests and scripts', async () => {
    const pdf = await renderer.render(
      `<img src="http://127.0.0.1:${port}/track.png"><link rel="stylesheet" href="http://127.0.0.1:${port}/a.css"><script>fetch('http://127.0.0.1:${port}/js')</script>`,
    );
    expect(pdf.byteLength).toBeGreaterThan(0);
    expect(hits).toBe(0);
  }, 60_000);
});
