import type { Browser, PDFOptions } from 'puppeteer-core';

export interface PdfRendererOptions {
  /** Path to Chrome or Chromium (e.g. PDF_CHROMIUM_PATH). */
  executablePath: string;
  /** Extra launch flags; containers usually need `--no-sandbox`. */
  args?: string[];
  /** Milliseconds a page may take (default 30 s). */
  timeoutMs?: number;
}

export interface RenderOptions {
  format?: PDFOptions['format'];
  landscape?: boolean;
  margin?: PDFOptions['margin'];
  /** Repeated header/footer HTML (Chromium's templates: `<span class="pageNumber">`). */
  headerTemplate?: string;
  footerTemplate?: string;
}

/**
 * Renders HTML to PDF with headless Chromium. Pages run with JavaScript off and every network
 * request blocked except inline `data:` URLs (embed fonts and images as data URLs), so a value
 * placed in a template cannot run code or reach the network. One browser is started lazily and
 * reused; call `close()` on shutdown.
 */
export class PdfRenderer {
  private browser: Promise<Browser> | null = null;

  constructor(private readonly options: PdfRendererOptions) {}

  private async getBrowser(): Promise<Browser> {
    if (!this.browser) {
      const { launch } = await import('puppeteer-core');
      this.browser = launch({
        executablePath: this.options.executablePath,
        headless: true,
        args: ['--disable-gpu', '--disable-dev-shm-usage', ...(this.options.args ?? [])],
      }).catch((e: unknown) => {
        this.browser = null;
        throw e;
      });
    }
    return this.browser;
  }

  async render(htmlContent: string, options: RenderOptions = {}): Promise<Uint8Array> {
    const browser = await this.getBrowser();
    const page = await browser.newPage();
    const timeout = this.options.timeoutMs ?? 30_000;
    try {
      page.setDefaultTimeout(timeout);
      await page.setJavaScriptEnabled(false);
      await page.setRequestInterception(true);
      page.on('request', (req) => {
        const url = req.url();
        if (url.startsWith('data:') || url === 'about:blank') void req.continue();
        else void req.abort('blockedbyclient');
      });
      await page.setContent(htmlContent, { waitUntil: 'load', timeout });
      const withHeader = Boolean(options.headerTemplate || options.footerTemplate);
      const pdf = await page.pdf({
        format: options.format ?? 'A4',
        landscape: options.landscape ?? false,
        printBackground: true,
        margin: options.margin ?? { top: '16mm', bottom: '16mm', left: '12mm', right: '12mm' },
        displayHeaderFooter: withHeader,
        headerTemplate: options.headerTemplate ?? '<span></span>',
        footerTemplate: options.footerTemplate ?? '<span></span>',
        timeout,
      });
      return new Uint8Array(pdf);
    } finally {
      await page.close().catch(() => undefined);
    }
  }

  async close(): Promise<void> {
    const browser = this.browser;
    this.browser = null;
    if (browser) await (await browser).close();
  }
}
