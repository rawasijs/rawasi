import { describe, expect, it } from 'vitest';
import { contentDisposition } from '../content-disposition';

describe('contentDisposition', () => {
  it('keeps an Arabic name in UTF-8, with an ASCII fallback', () => {
    expect(contentDisposition('فاتورة 12.pdf')).toBe(
      `attachment; filename="______ 12.pdf"; filename*=UTF-8''%D9%81%D8%A7%D8%AA%D9%88%D8%B1%D8%A9%2012.pdf`,
    );
  });
  it('lets no quote, slash or line break into the header', () => {
    const header = contentDisposition('a"b\r\nSet-Cookie: x/..\\y.pdf', 'inline');
    expect(header.startsWith('inline; filename="a_b__Set-Cookie: x_.._y.pdf"')).toBe(true);
    expect(header).not.toMatch(/[\r\n]/);
    expect(contentDisposition('  ')).toBe(`attachment; filename="file"; filename*=UTF-8''file`);
  });
});
