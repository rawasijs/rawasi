# @rawasi/pdf

HTML to PDF with Chromium, locked down.

```bash
pnpm add @rawasi/pdf
```

```ts
const pdf = new PdfRenderer({ executablePath: env.PDF_CHROMIUM_PATH, args: ['--no-sandbox'] });
const bytes = await pdf.render(
  html`<h1>${invoice.number}</h1>
    ${raw(rowsHtml)}`,
);
```

Scripts off, every network request blocked (embed fonts and images as data URLs).

---

Part of [Rawasi](https://github.com/rawasijs/rawasi), the foundation for NestJS, React and Expo apps made for Saudi Arabia and the Arabic world. MIT license.
