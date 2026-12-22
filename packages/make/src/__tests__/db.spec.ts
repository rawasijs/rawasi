import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createServer, type AddressInfo, type Server } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';
import {
  dbStart,
  dbStatus,
  dbStop,
  parseDatabaseUrl,
  platformPackage,
  portTaken,
  readDatabase,
} from '../db';

const MAKE = join(dirname(fileURLToPath(import.meta.url)), '../..');
const require = createRequire(import.meta.url);

/** A port nothing listens on (the system's pick, released at once). */
async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const { port } = server.address() as AddressInfo;
  await new Promise((done) => server.close(done));
  return port;
}

const made: string[] = [];
afterAll(async () => {
  // A test that failed half way may have left its server running.
  for (const dir of made) {
    await dbStop(dir).catch(() => false);
    rmSync(dir, { recursive: true, force: true });
  }
});

/**
 * A project with an API .env naming `url`, and (unless `bare`) this package's embedded-postgres in
 * its node_modules. As root PostgreSQL runs as the postgres user, which must reach the folder.
 */
function project(url: string | null, bare = false): string {
  const root = mkdtempSync(join(tmpdir(), 'rawasi-db-'));
  made.push(root);
  chmodSync(root, 0o755);
  writeFileSync(join(root, 'package.json'), '{ "name": "p", "private": true }\n');
  if (!bare) {
    mkdirSync(join(root, 'node_modules'));
    symlinkSync(
      join(MAKE, 'node_modules/embedded-postgres'),
      join(root, 'node_modules/embedded-postgres'),
      'dir',
    );
  }
  if (url !== null) {
    mkdirSync(join(root, 'apps/api'), { recursive: true });
    writeFileSync(join(root, 'apps/api/.env'), `PORT=3000\nDATABASE_URL=${url}\nJWT_SECRET=x\n`);
  }
  return root;
}

describe('parseDatabaseUrl', () => {
  it('reads the user, password, port and database of a local address', () => {
    expect(parseDatabaseUrl('postgresql://app:secret@127.0.0.1:54329/acme')).toEqual({
      host: '127.0.0.1',
      port: 54329,
      user: 'app',
      password: 'secret',
      database: 'acme',
    });
  });

  it('takes localhost and postgres://, decodes, and defaults the port', () => {
    expect(parseDatabaseUrl('postgres://a%40b:p%2Fw@localhost/my%20db')).toMatchObject({
      host: '127.0.0.1',
      port: 5432,
      user: 'a@b',
      password: 'p/w',
      database: 'my db',
    });
  });

  it('refuses another host, another kind of database and a missing part', () => {
    expect(() => parseDatabaseUrl('postgresql://app:app@db.example.com:5432/app')).toThrow(
      /this computer/,
    );
    expect(() => parseDatabaseUrl('mysql://app:app@127.0.0.1/app')).toThrow(/docker compose/);
    expect(() => parseDatabaseUrl('redis://app:app@127.0.0.1/app')).toThrow(/postgresql/);
    expect(() => parseDatabaseUrl('postgresql://app@127.0.0.1:5432/app')).toThrow(/password/);
    expect(() => parseDatabaseUrl('postgresql://app:app@127.0.0.1:5432/')).toThrow(/database/);
    expect(() => parseDatabaseUrl('not a url')).toThrow(/not an address/);
  });
});

describe('platformPackage', () => {
  it('names the package with this computer’s binaries', () => {
    expect(platformPackage('darwin', 'arm64')).toBe('@embedded-postgres/darwin-arm64');
    expect(platformPackage('linux', 'x64')).toBe('@embedded-postgres/linux-x64');
    expect(platformPackage('win32', 'x64')).toBe('@embedded-postgres/windows-x64');
  });

  it('refuses a computer it has none for', () => {
    expect(() => platformPackage('win32', 'arm64')).toThrow(/Docker/);
    expect(() => platformPackage('freebsd', 'x64')).toThrow(/freebsd/);
  });
});

describe('readDatabase', () => {
  it('reads DATABASE_URL from apps/api/.env, quoted or not', () => {
    const root = project('"postgresql://app:app@127.0.0.1:54400/acme"', true);
    expect(readDatabase(root)).toMatchObject({ port: 54400, database: 'acme' });
  });

  it('says to run db:setup when there is no .env, and asks for DATABASE_URL', () => {
    expect(() => readDatabase(project(null, true))).toThrow(/pnpm db:setup/);
    const root = project('', true);
    expect(() => readDatabase(root)).toThrow(/Set DATABASE_URL/);
  });
});

describe('portTaken', () => {
  it('sees a port something listens on, and one nothing does', async () => {
    const server: Server = createServer();
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    expect(await portTaken(port)).toBe(true);
    await new Promise((done) => server.close(done));
    expect(await portTaken(port)).toBe(false);
  });
});

describe('the project’s own PostgreSQL', () => {
  it('is created on the first start, then stopped, started and stopped again with its data', async () => {
    const port = await freePort();
    const root = project(`postgresql://app:app-password@127.0.0.1:${port}/acme`);
    expect(await dbStatus(root)).toEqual({ created: false, running: false, port });

    expect(await dbStart(root)).toEqual({ started: true, created: true, port });
    expect(await dbStatus(root)).toEqual({ created: true, running: true, port });

    // The database DATABASE_URL names is there, with its user and password.
    const pg = createRequire(require.resolve('embedded-postgres'))('pg') as {
      Client: new (c: object) => {
        connect(): Promise<void>;
        query(q: string): Promise<{ rows: { n: number }[] }>;
        end(): Promise<void>;
      };
    };
    const client = new pg.Client({
      host: '127.0.0.1',
      port,
      user: 'app',
      password: 'app-password',
      database: 'acme',
    });
    await client.connect();
    await client.query('CREATE TABLE kept (n int); INSERT INTO kept VALUES (7)');
    await client.end();

    expect(await dbStart(root)).toEqual({ started: false, created: false, port });
    expect(await dbStop(root)).toBe(true);
    expect(await dbStatus(root)).toEqual({ created: true, running: false, port });
    expect(await dbStop(root)).toBe(false);

    expect(await dbStart(root)).toEqual({ started: true, created: false, port });
    const again = new pg.Client({
      host: '127.0.0.1',
      port,
      user: 'app',
      password: 'app-password',
      database: 'acme',
    });
    await again.connect();
    expect((await again.query('SELECT n FROM kept')).rows).toEqual([{ n: 7 }]);
    await again.end();
    expect(await dbStop(root)).toBe(true);
  });

  it('refuses a port another program holds', async () => {
    const server = createServer();
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    try {
      const root = project(`postgresql://app:app@127.0.0.1:${port}/acme`);
      await expect(dbStart(root)).rejects.toThrow(new RegExp(`Port ${port} is taken`));
    } finally {
      await new Promise((done) => server.close(done));
    }
  });

  it('says how to install the binaries when the project has none', async () => {
    const root = project(`postgresql://app:app@127.0.0.1:${await freePort()}/acme`, true);
    await expect(dbStart(root)).rejects.toThrow(/pnpm add -D embedded-postgres/);
  });

  it('has nothing to stop before it was created', async () => {
    expect(await dbStop(project(`postgresql://app:app@127.0.0.1:${await freePort()}/a`))).toBe(
      false,
    );
  });
});
