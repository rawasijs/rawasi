import { lookup as resolveAll } from 'node:dns';
import { Agent as HttpAgent, request as httpRequest, type IncomingMessage } from 'node:http';
import { Agent as HttpsAgent, request as httpsRequest } from 'node:https';
import type { LookupFunction } from 'node:net';
import { Readable } from 'node:stream';
import { createBrotliDecompress, createGunzip, createInflate } from 'node:zlib';
import {
  assertSafeUrl,
  isPrivateAddress,
  UrlNotAllowedError,
  type SafeUrlOptions,
} from './safe-url';

export interface SafeFetchInit {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Uint8Array;
  signal?: AbortSignal;
}

type Resolve = NonNullable<SafeUrlOptions['resolve']>;

/** The names a connection may be made to: the address it opens is the one that is checked. */
function publicOnly(resolve?: Resolve): LookupFunction {
  return (host, options, done) => {
    const answer = (found: { address: string; family: number }[]) => {
      const [first] = found;
      if (!first || found.some((a) => isPrivateAddress(a.address)))
        return done(new UrlNotAllowedError(host, 'private'), '', 0);
      if (options.all) return done(null, found);
      done(null, first.address, first.family);
    };
    if (resolve) {
      resolve(host).then(
        (ips) => answer(ips.map((address) => ({ address, family: address.includes(':') ? 6 : 4 }))),
        () => done(new UrlNotAllowedError(host, 'dns'), '', 0),
      );
      return;
    }
    resolveAll(host, { ...options, all: true }, (error, found) =>
      error ? done(error, '', 0) : answer(found),
    );
  };
}

// Connections of their own, kept open between calls: one opened elsewhere in the app, to an address
// nobody checked, is never taken for one of these.
const secure = new HttpsAgent({ keepAlive: true, lookup: publicOnly() });
const plain = new HttpAgent({ keepAlive: true, lookup: publicOnly() });

/** What a compressed answer is, unpacked as it is read. */
function unpacked(res: IncomingMessage): Readable {
  const how = res.headers['content-encoding']?.trim().toLowerCase();
  const by =
    how === 'gzip' || how === 'x-gzip'
      ? createGunzip()
      : how === 'br'
        ? createBrotliDecompress()
        : how === 'deflate'
          ? createInflate()
          : null;
  if (!by) return res;
  res.on('error', (e) => by.destroy(e));
  by.on('close', () => res.destroy());
  return res.pipe(by);
}

const EMPTY = new Set([204, 205, 304]);

function answerOf(res: IncomingMessage): Response {
  const headers = new Headers();
  for (let i = 0; i < res.rawHeaders.length; i += 2)
    headers.append(res.rawHeaders[i]!, res.rawHeaders[i + 1]!);
  const status = res.statusCode ?? 0;
  const init = { status, statusText: res.statusMessage ?? '', headers };
  if (EMPTY.has(status)) {
    res.resume();
    return new Response(null, init);
  }
  const body = unpacked(res);
  if (body !== res) for (const name of ['content-encoding', 'content-length']) headers.delete(name);
  return new Response(Readable.toWeb(body) as ReadableStream<Uint8Array>, init);
}

/**
 * `fetch` for an address a person gave (a webhook, an AI provider): checked by `assertSafeUrl`, and
 * the address the connection opens is checked again as it is opened, so a name that answers a
 * public address to the check and a private one to the connection (DNS rebinding) gets nowhere.
 * A redirect is answered as it came, never followed. Throws `UrlNotAllowedError` when refused.
 */
export async function safeFetch(
  address: string,
  init: SafeFetchInit = {},
  options: SafeUrlOptions = {},
): Promise<Response> {
  const url = await assertSafeUrl(address, options);
  const https = url.protocol === 'https:';
  const { resolve, allowPrivate } = options;
  // A resolver of the caller's own is asked for each connection, which is then closed.
  const connect = allowPrivate
    ? {}
    : resolve
      ? { agent: false as const, lookup: publicOnly(resolve) }
      : { agent: https ? secure : plain };
  return new Promise((done, failed) => {
    // The reason given to the signal (`TimeoutError`), as `fetch` throws it.
    const fail = (e: Error) => failed(init.signal?.aborted ? (init.signal.reason as Error) : e);
    const req = (https ? httpsRequest : httpRequest)(
      url,
      {
        method: init.method ?? 'GET',
        headers: {
          ...init.headers,
          ...(init.body === undefined
            ? {}
            : { 'content-length': String(Buffer.byteLength(init.body)) }),
        },
        signal: init.signal,
        ...connect,
      },
      (res) => {
        try {
          done(answerOf(res));
        } catch (e) {
          res.destroy();
          fail(e as Error);
        }
      },
    );
    req.on('error', fail);
    req.end(init.body);
  });
}
