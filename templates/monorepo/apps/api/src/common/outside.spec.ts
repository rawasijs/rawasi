import { gzipSync } from 'node:zlib';
import { beforeEach, describe, expect, it } from 'vitest';
import { Outside, type OutsideAnswer } from './outside';

const answer = (over: Partial<OutsideAnswer> & { text?: string } = {}): OutsideAnswer => ({
  status: 200,
  headers: { 'content-type': 'text/html; charset=utf-8' },
  body: Buffer.from(over.text ?? 'مرحبًا'),
  ...over,
});

describe('Outside', () => {
  let pages: Record<string, OutsideAnswer | Error>;
  let asked: string[];
  let outside: Outside;
  /** What each name answers to; a public address unless said. */
  let names: Record<string, string>;

  beforeEach(() => {
    pages = {};
    asked = [];
    names = {};
    outside = new Outside((url) => {
      asked.push(url.href);
      const page = pages[url.href];
      if (page instanceof Error) return Promise.reject(page);
      return Promise.resolve(page ?? answer({ status: 404 }));
    });
    outside.resolve = (host) => Promise.resolve([names[host] ?? '93.184.216.34']);
  });
  const codeOf = (work: Promise<unknown>) =>
    work.then(
      () => 'read',
      (e: Error) => e.message,
    );

  it('reads a page, unpacked and in the alphabet it was written in', async () => {
    pages['https://example.com/a'] = answer({
      headers: { 'content-type': 'text/html', 'content-encoding': 'gzip' },
      body: gzipSync('أهلًا'),
    });
    expect(await outside.read('https://example.com/a')).toEqual({
      url: 'https://example.com/a',
      text: 'أهلًا',
    });
    pages['https://example.com/b'] = answer({
      headers: { 'content-type': 'text/html; charset=windows-1256' },
      body: Buffer.from([0xc3, 0xe5, 0xe1, 0xc7]),
    });
    expect((await outside.read('https://example.com/b')).text).toBe('أهلا');
  });

  it('never asks a private address, first or after a redirect', async () => {
    names['inside.example.com'] = '10.0.0.5';
    for (const bad of [
      'http://example.com/',
      'https://example.com:8443/',
      'https://127.0.0.1/',
      'https://inside.example.com/',
    ])
      expect(await codeOf(outside.read(bad)), bad).toBe('ADDRESS_NOT_ALLOWED');
    expect(asked).toEqual([]);
    pages['https://example.com/go'] = answer({
      status: 302,
      headers: { location: 'https://inside.example.com/secret' },
    });
    expect(await codeOf(outside.read('https://example.com/go'))).toBe('ADDRESS_NOT_ALLOWED');
    expect(asked).toEqual(['https://example.com/go']);
  });

  it('says why a page was not read', async () => {
    pages['https://example.com/pdf'] = answer({ headers: { 'content-type': 'application/pdf' } });
    pages['https://example.com/down'] = answer({ status: 503 });
    pages['https://example.com/gone'] = new Error('socket hang up');
    pages['https://example.com/bomb'] = answer({
      headers: { 'content-type': 'text/html', 'content-encoding': 'gzip' },
      body: gzipSync(Buffer.alloc(4 * 1024 * 1024)),
    });
    pages['https://example.com/loop'] = answer({ status: 301, headers: { location: '/loop' } });
    const code = (path: string) => codeOf(outside.read(`https://example.com/${path}`));
    expect(await code('pdf')).toBe('NOT_READABLE');
    expect(await code('down')).toBe('NOT_ANSWERING');
    expect(await code('gone')).toBe('NOT_ANSWERING');
    expect(await code('none')).toBe('REFUSED');
    expect(await code('bomb')).toBe('TOO_BIG');
    expect(await code('loop')).toBe('NOT_READABLE');
  });

  it('follows a short link until it is what is looked for', async () => {
    const to = (location: string) => answer({ status: 302, headers: { location } });
    pages['https://s.example/x'] = to('https://s.example/y');
    pages['https://s.example/y'] = to('https://maps.example/place');
    const place = (at: string) => at.startsWith('https://maps.example/');
    expect(await outside.leadsTo('https://s.example/x', place)).toBe('https://maps.example/place');
    expect(await outside.leadsTo('https://s.example/none', place)).toBeNull();
  });
});
