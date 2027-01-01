import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { safeFetch } from '../safe-fetch';
import { UrlNotAllowedError } from '../safe-url';

const local = { allowHttp: true, allowPrivate: true };

describe('safeFetch', () => {
  let server: Server;
  let port: number;
  const asked: string[] = [];
  beforeAll(async () => {
    server = createServer((req, res) => {
      asked.push(`${req.method} ${req.url}`);
      if (req.url === '/moved') return res.writeHead(302, { location: '/echo' }).end();
      if (req.url === '/empty') return res.writeHead(204).end();
      if (req.url === '/never') return;
      if (req.url === '/packed')
        return res.writeHead(200, { 'content-encoding': 'gzip' }).end(gzipSync('{"packed":true}'));
      const parts: Buffer[] = [];
      req.on('data', (part: Buffer) => parts.push(part));
      req.on('end', () =>
        res
          .writeHead(201, { 'content-type': 'application/json', 'x-key': req.headers['x-key'] })
          .end(Buffer.concat(parts)),
      );
    });
    await new Promise<void>((up) => server.listen(0, '127.0.0.1', up));
    port = (server.address() as AddressInfo).port;
  });
  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });
  const at = (path: string, host = '127.0.0.1') => `http://${host}:${port}${path}`;

  it('sends and answers as fetch does', async () => {
    const res = await safeFetch(
      at('/echo'),
      { method: 'POST', headers: { 'x-key': 'k' }, body: '{"name":"سارة"}' },
      local,
    );
    expect([res.status, res.ok, res.headers.get('x-key')]).toEqual([201, true, 'k']);
    expect(await res.json()).toEqual({ name: 'سارة' });
  });

  it('answers a redirect without following it, one with no body, and one that came packed', async () => {
    const moved = await safeFetch(at('/moved'), {}, local);
    expect([moved.status, moved.headers.get('location')]).toEqual([302, '/echo']);
    expect((await safeFetch(at('/empty'), {}, local)).status).toBe(204);
    expect(await (await safeFetch(at('/packed'), {}, local)).json()).toEqual({ packed: true });
  });

  it('opens no connection to a name that turned private after it was checked', async () => {
    asked.length = 0;
    const resolve = vi
      .fn<(host: string) => Promise<string[]>>()
      .mockResolvedValueOnce(['93.184.215.14'])
      .mockResolvedValue(['127.0.0.1']);
    const call = safeFetch(at('/echo', 'rebind.example'), {}, { allowHttp: true, resolve });
    await expect(call).rejects.toBeInstanceOf(UrlNotAllowedError);
    expect(resolve).toHaveBeenCalledTimes(2);
    expect(asked).toEqual([]);
  });

  it('refuses a private address before anything is sent', async () => {
    asked.length = 0;
    await expect(safeFetch(at('/echo'), {}, { allowHttp: true })).rejects.toMatchObject({
      reason: 'private',
    });
    expect(asked).toEqual([]);
  });

  it('stops when its signal does, saying why, and when nobody answers', async () => {
    const signal = AbortSignal.timeout(30);
    await expect(safeFetch(at('/never'), { signal }, local)).rejects.toMatchObject({
      name: 'TimeoutError',
    });
    await expect(safeFetch('http://127.0.0.1:1/', {}, local)).rejects.toMatchObject({
      code: 'ECONNREFUSED',
    });
  });
});
