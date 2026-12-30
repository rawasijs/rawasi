import { lookup as resolveAll } from 'node:dns';
import { request } from 'node:https';
import type { LookupFunction } from 'node:net';
import { promisify } from 'node:util';
import { brotliDecompress, gunzip, inflate } from 'node:zlib';
import { Inject, Injectable } from '@nestjs/common';
import { assertSafeUrl, isPrivateAddress, UrlNotAllowedError } from '@rawasi/server';

/** Why an address could not be read, in the app's own codes. */
export const OUTSIDE_PROBLEMS = [
  'ADDRESS_NOT_ALLOWED',
  'NOT_ANSWERING',
  'REFUSED',
  'TOO_BIG',
  'NOT_READABLE',
] as const;
export type OutsideProblem = (typeof OUTSIDE_PROBLEMS)[number];

export class OutsideError extends Error {
  constructor(readonly code: OutsideProblem) {
    super(code);
    this.name = 'OutsideError';
  }
}

export interface OutsideAnswer {
  status: number;
  headers: Record<string, string | undefined>;
  body: Buffer;
}
/** What is asked for, and how much of it is taken. */
export interface OutsideWant {
  accept: string;
  maxBytes: number;
}
/** One request, no redirect followed; a test puts its own in its place. */
export type OutsideRequest = (
  url: URL,
  signal: AbortSignal,
  want?: OutsideWant,
) => Promise<OutsideAnswer>;
export const OUTSIDE_REQUEST = Symbol('OUTSIDE_REQUEST');

const TIMEOUT_MS = 20_000;
/** While someone waits for a page to be saved. */
const SHORT_MS = 6_000;
const MAX_BYTES = 3 * 1024 * 1024;
const PAGE: OutsideWant = {
  accept: 'text/html, application/rss+xml, application/atom+xml, application/xml;q=0.9',
  maxBytes: MAX_BYTES,
};
const MOST_REDIRECTS = 4;
const REDIRECTS = new Set([301, 302, 303, 307, 308]);
const READABLE = /^(text\/|application\/(xhtml\+xml|xml|rss\+xml|atom\+xml|rdf\+xml))/i;

/**
 * The address the connection is made to is itself checked: a name that answers a public address
 * to the first check and a private one to the connection gets nowhere.
 */
const publicOnly: LookupFunction = (host, options, done) =>
  resolveAll(host, { ...options, all: true }, (error, found) => {
    if (error) return done(error, '', 0);
    const [first] = found;
    if (!first || found.some((a) => isPrivateAddress(a.address)))
      return done(new OutsideError('ADDRESS_NOT_ALLOWED'), '', 0);
    if (options.all) return done(null, found);
    done(null, first.address, first.family);
  });

export const requestOutside: OutsideRequest = (url, signal, want = PAGE) =>
  new Promise((resolve, reject) => {
    const req = request(
      url,
      {
        signal,
        lookup: publicOnly,
        headers: {
          accept: want.accept,
          'accept-encoding': 'gzip, br',
          'user-agent': 'Mozilla/5.0 (compatible; SiteReader/1.0)',
        },
      },
      (res) => {
        const parts: Buffer[] = [];
        let size = 0;
        res.on('data', (part: Buffer) => {
          size += part.length;
          if (size > want.maxBytes) req.destroy(new OutsideError('TOO_BIG'));
          else parts.push(part);
        });
        res.on('error', reject);
        res.on('end', () =>
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers as Record<string, string | undefined>,
            body: Buffer.concat(parts),
          }),
        );
      },
    );
    req.on('error', reject);
    req.end();
  });

const UNPACK = {
  gzip: promisify(gunzip),
  br: promisify(brotliDecompress),
  deflate: promisify(inflate),
} as const;

/** What a page weighs unpacked counts too: a small file may hold a very large one. */
async function unpacked(answer: OutsideAnswer, maxBytes = MAX_BYTES): Promise<Buffer> {
  const how = answer.headers['content-encoding']?.trim().toLowerCase();
  if (!how || how === 'identity') return answer.body;
  if (!(how in UNPACK)) throw new OutsideError('NOT_READABLE');
  try {
    return await UNPACK[how as keyof typeof UNPACK](answer.body, { maxOutputLength: maxBytes });
  } catch (e) {
    const big = (e as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE';
    throw new OutsideError(big ? 'TOO_BIG' : 'NOT_READABLE');
  }
}

/** The words in the alphabet they were written in: UTF-8, or what the page or its server says. */
function decoded(body: Buffer, type: string): string {
  const named =
    /charset=["']?([\w-]+)/i.exec(type)?.[1] ??
    /(?:charset|encoding)=["']?([\w-]+)/i.exec(body.subarray(0, 2048).toString('latin1'))?.[1];
  try {
    return new TextDecoder(named ?? 'utf-8').decode(body);
  } catch {
    return new TextDecoder().decode(body);
  }
}

type Resolve = (host: string) => Promise<string[]>;

/** Refuses, before anything is asked, what is plainly not a public https address. */
export async function assertOutside(url: string, resolve?: Resolve): Promise<URL> {
  try {
    return await assertSafeUrl(url, { allowedPorts: [443], ...(resolve ? { resolve } : {}) });
  } catch (e) {
    if (!(e instanceof UrlNotAllowedError)) throw e;
    throw new OutsideError(e.reason === 'dns' ? 'NOT_ANSWERING' : 'ADDRESS_NOT_ALLOWED');
  }
}

/** Reads what the staff named (pages, feeds, files), on the open web only. */
@Injectable()
export class Outside {
  /** A test answers names itself. */
  resolve?: Resolve;

  constructor(@Inject(OUTSIDE_REQUEST) private readonly ask: OutsideRequest) {}

  /** The page at an address. */
  async read(address: string): Promise<{ url: string; text: string }> {
    const { url, answer } = await this.follow(address, PAGE);
    const type = answer.headers['content-type'] ?? '';
    if (type && !READABLE.test(type)) throw new OutsideError('NOT_READABLE');
    return { url, text: decoded(await unpacked(answer), type) };
  }

  /** The file at an address, whatever it says it is: its bytes are for the caller to judge. */
  async file(address: string, want: OutsideWant): Promise<{ url: string; body: Buffer }> {
    const { url, answer } = await this.follow(address, want);
    return { url, body: await unpacked(answer, want.maxBytes) };
  }

  /**
   * Where a short link leads: its redirects followed, each checked as the first was, until one is
   * what is looked for. Null: none was.
   */
  async leadsTo(address: string, wanted: (address: string) => boolean): Promise<string | null> {
    const signal = AbortSignal.timeout(SHORT_MS);
    let next = address;
    for (let hop = 0; hop < MOST_REDIRECTS; hop += 1) {
      const url = await assertOutside(next, this.resolve);
      const answer = await this.once(url, signal, PAGE);
      const to = answer.headers.location;
      if (!REDIRECTS.has(answer.status) || !to || !URL.canParse(to, url.href)) return null;
      next = new URL(to, url.href).href;
      if (wanted(next)) return next;
    }
    return null;
  }

  /** What an address answers, its redirects followed, each checked as the first was. */
  private async follow(
    address: string,
    want: OutsideWant,
  ): Promise<{ url: string; answer: OutsideAnswer }> {
    const signal = AbortSignal.timeout(TIMEOUT_MS);
    let next = address;
    for (let hop = 0; hop <= MOST_REDIRECTS; hop += 1) {
      const url = await assertOutside(next, this.resolve);
      const answer = await this.once(url, signal, want);
      const to = answer.headers.location;
      if (REDIRECTS.has(answer.status) && to) {
        if (!URL.canParse(to, url.href)) throw new OutsideError('NOT_READABLE');
        next = new URL(to, url.href).href;
        continue;
      }
      if (answer.status >= 500 || answer.status === 429) throw new OutsideError('NOT_ANSWERING');
      if (answer.status !== 200) throw new OutsideError('REFUSED');
      return { url: url.href, answer };
    }
    throw new OutsideError('NOT_READABLE');
  }

  private async once(url: URL, signal: AbortSignal, want: OutsideWant): Promise<OutsideAnswer> {
    try {
      return await this.ask(url, signal, want);
    } catch (e) {
      throw e instanceof OutsideError ? e : new OutsideError('NOT_ANSWERING');
    }
  }
}
