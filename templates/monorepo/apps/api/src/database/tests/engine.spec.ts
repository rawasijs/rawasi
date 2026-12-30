import { afterEach, describe, expect, it, vi } from 'vitest';
import { Prisma } from '../../generated/prisma';
import {
  anyCase,
  byName,
  engine,
  ignoringCase,
  searchKeySql,
  serverProblem,
  textList,
  upserting,
  uuid,
  type Engine,
} from '../engine';

const on = (which: Engine) =>
  vi.stubEnv('DATABASE_URL', which === 'mysql' ? 'mysql://u@h/app' : 'postgresql://u@h/app');
afterEach(() => vi.unstubAllEnvs());

describe('engine', () => {
  it('is the one DATABASE_URL names', () => {
    on('mysql');
    expect(engine()).toBe('mysql');
    on('postgresql');
    expect(engine()).toBe('postgresql');
    vi.stubEnv('DATABASE_URL', 'postgres://u@h/app');
    expect(engine()).toBe('postgresql');
  });

  it('writes an id, a search and an order as each engine takes them', () => {
    on('postgresql');
    expect(uuid('x').text).toBe('$1::uuid');
    expect(searchKeySql('n.name').sql).toBe('rawasi_search_key(n.name)');
    expect(ignoringCase({ contains: 'a' })).toEqual({ contains: 'a', mode: 'insensitive' });
    expect(byName()).toEqual([{ name: 'asc' }]);
    expect(byName('title')).toEqual([{ title: 'asc' }]);
    on('mysql');
    expect(uuid('x')).toMatchObject({ sql: '?', values: ['x'] });
    expect(searchKeySql('n.name').sql).toContain('REGEXP_REPLACE(n.name,');
    expect(ignoringCase({ contains: 'a' })).toEqual({ contains: 'a' });
    expect(byName()).toEqual([{ searchText: 'asc' }, { name: 'asc' }]);
    expect(byName('title')).toEqual([{ searchText: 'asc' }, { title: 'asc' }]);
  });
});

describe('serverProblem', () => {
  /** A server with these settings, as SHOW VARIABLES answers. */
  const server = (settings: Record<string, string>) => ({
    $queryRaw: vi
      .fn()
      .mockResolvedValue(
        Object.entries(settings).map(([Variable_name, Value]) => ({ Variable_name, Value })),
      ),
  });

  it('names what a MariaDB that refuses writes made together has to be told', async () => {
    on('mysql');
    const asItComes = { innodb_snapshot_isolation: 'ON', tx_isolation: 'REPEATABLE-READ' };
    expect(await serverProblem(server(asItComes))).toContain('READ-COMMITTED');
    expect(
      await serverProblem(server({ ...asItComes, tx_isolation: 'READ-COMMITTED' })),
    ).toBeUndefined();
    // MariaDB before 11.6, and MySQL, which has neither name.
    expect(
      await serverProblem(server({ ...asItComes, innodb_snapshot_isolation: 'OFF' })),
    ).toBeUndefined();
    expect(await serverProblem(server({}))).toBeUndefined();
  });

  it('asks PostgreSQL nothing', async () => {
    on('postgresql');
    const db = server({});
    expect(await serverProblem(db)).toBeUndefined();
    expect(db.$queryRaw).not.toHaveBeenCalled();
  });
});

describe('textList', () => {
  it('reads a JSON list of texts, and nothing else', () => {
    expect(textList(['a', 'b'])).toEqual(['a', 'b']);
    expect(textList(['a', 1, null])).toEqual(['a']);
    expect(textList(null)).toEqual([]);
    expect(textList(undefined)).toEqual([]);
    expect(textList({ a: 'b' })).toEqual([]);
  });
});

describe('upserting', () => {
  const error = (code: string) =>
    new Prisma.PrismaClientKnownRequestError('', { code, clientVersion: '6' });

  it('on MySQL tries once more when another request made the record in between', async () => {
    on('mysql');
    const write = vi.fn().mockRejectedValueOnce(error('P2002')).mockResolvedValueOnce('saved');
    expect(await upserting(write)).toBe('saved');
    expect(write).toHaveBeenCalledTimes(2);
  });

  it('passes on any other error, and on PostgreSQL every one', async () => {
    on('mysql');
    const gone = vi.fn().mockRejectedValue(error('P2003'));
    await expect(upserting(gone)).rejects.toMatchObject({ code: 'P2003' });
    expect(gone).toHaveBeenCalledTimes(1);
    on('postgresql');
    const taken = vi.fn().mockRejectedValue(error('P2002'));
    await expect(upserting(taken)).rejects.toMatchObject({ code: 'P2002' });
    expect(taken).toHaveBeenCalledTimes(1);
  });
});

describe('anyCase', () => {
  it('looks for what is typed, and for it in small letters', () => {
    expect(anyCase('/Offers')).toEqual(['/Offers', '/offers']);
    expect(anyCase('/عروض')).toEqual(['/عروض']);
  });
});
