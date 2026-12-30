import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { RefreshTokenRecord } from '@rawasi/nest-auth';
// rawasi:feature organizations
import { memberPermissions } from '@rawasi/nest-organizations';
// rawasi:end organizations
import { heldKeys } from '../../common/authority';
import { ignoringCase, textList } from '../../database/engine';
import { nameSearch } from '../../database/name-search';
import { PrismaService, type Db } from '../../database/prisma.service';
import type { Connection, OauthClient, Prisma } from '../../generated/prisma';
import type {
  Before,
  ClientRow,
  CodeRow,
  ConnectionKind,
  ConnectionRow,
  Holder,
  IConnectionsRepository,
  NewCall,
  NewCode,
  NewConnection,
  NewToken,
} from './interfaces/connections.repository.interface';
import { givableKeys, STAFF_SCOPE } from './scope';

const include = { user: { select: { id: true, name: true, isActive: true } } } as const;
const live = (now: Date): Prisma.ConnectionWhereInput => ({
  revokedAt: null,
  OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
});

/** Those still on in a scope, by their name or their person's. */
const on = (q: { scopeId: string; search?: string }, now: Date): Prisma.ConnectionWhereInput => ({
  scopeId: q.scopeId,
  AND: [
    live(now),
    ...(q.search
      ? [
          {
            OR: [
              { name: ignoringCase({ contains: q.search }) },
              { user: { OR: nameSearch(q.search) } },
            ],
          },
        ]
      : []),
  ],
});

const toRow = (c: Connection & Pick<ConnectionRow, 'user'>): ConnectionRow => ({
  ...c,
  kind: c.kind as ConnectionKind,
  permissions: textList(c.permissions),
});
const toClient = (c: OauthClient): ClientRow => ({ ...c, redirectUris: textList(c.redirectUris) });

@Injectable()
export class ConnectionsRepository implements IConnectionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async holder(userId: string, scopeId: string): Promise<Holder | null> {
    const givable = givableKeys(scopeId);
    // rawasi:feature organizations
    if (scopeId !== STAFF_SCOPE) {
      const member = await this.prisma.membership.findFirst({
        where: { userId, user: { isActive: true }, organization: { id: scopeId, isActive: true } },
        select: {
          id: true,
          grantedPermissions: true,
          deniedPermissions: true,
          role: { select: { isOwner: true, permissions: true } },
        },
      });
      if (!member) return null;
      const permissions = heldKeys({
        role: textList(member.role.permissions),
        granted: textList(member.grantedPermissions),
        denied: textList(member.deniedPermissions),
      });
      return {
        heldBy: member.id,
        permissions: memberPermissions({ isOwner: member.role.isOwner, permissions }, givable),
      };
    }
    // rawasi:end organizations
    const user = await this.prisma.user.findFirst({
      where: { id: userId, isActive: true },
      select: {
        isAdmin: true,
        grantedPermissions: true,
        deniedPermissions: true,
        role: { select: { permissions: true } },
      },
    });
    if (!user) return null;
    const held = new Set(
      heldKeys({
        role: textList(user.role?.permissions),
        granted: textList(user.grantedPermissions),
        denied: textList(user.deniedPermissions),
      }),
    );
    return {
      heldBy: STAFF_SCOPE,
      permissions: givable.filter((k) => user.isAdmin || held.has(k)),
    };
  }

  async working(rows: readonly ConnectionRow[]): Promise<Set<string>> {
    const active = rows.filter((r) => r.user.isActive);
    const held = await this.stillThere(active.map((r) => r.heldBy));
    return new Set(active.filter((r) => held.has(r.heldBy)).map((r) => r.id));
  }

  /** Of what connections are held by: the staff's own always, a membership until it ends. */
  private stillThere(_heldBy: string[]): Promise<Set<string>> {
    // rawasi:feature organizations
    const memberships = _heldBy.filter((id) => id !== STAFF_SCOPE);
    if (memberships.length > 0)
      return this.prisma.membership
        .findMany({ where: { id: { in: memberships } }, select: { id: true } })
        .then((found) => new Set([STAFF_SCOPE, ...found.map((m) => m.id)]));
    // rawasi:end organizations
    return Promise.resolve(new Set([STAFF_SCOPE]));
  }

  async findPage(q: { scopeId: string; search?: string; skip: number; take: number }, now: Date) {
    const where = on(q, now);
    const [rows, total] = await Promise.all([
      this.prisma.connection.findMany({
        where,
        include,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.connection.count({ where }),
    ]);
    return { rows: rows.map(toRow), total };
  }

  async lookup(
    q: { scopeId: string; search?: string; skip: number; take: number; ids: string[] },
    now: Date,
  ) {
    const where = on(q, now);
    const select = { id: true, name: true } as const;
    const [rows, total, pinned] = await Promise.all([
      this.prisma.connection.findMany({
        where,
        select,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.connection.count({ where }),
      q.skip === 0 && q.ids.length > 0
        ? this.prisma.connection.findMany({
            where: { scopeId: q.scopeId, id: { in: q.ids } },
            select,
          })
        : [],
    ]);
    const pinnedIds = new Set(pinned.map((r) => r.id));
    return { rows: [...pinned, ...rows.filter((r) => !pinnedIds.has(r.id))], total };
  }

  async find(id: string, now: Date, scopeId?: string) {
    const row = await this.prisma.connection.findFirst({
      where: { id, ...(scopeId === undefined ? {} : { scopeId }), ...live(now) },
      include,
    });
    return row && toRow(row);
  }

  async create(data: NewConnection, db: Db = this.prisma) {
    return toRow(await db.connection.create({ data, include }));
  }

  async update(id: string, data: { name?: string; permissions?: string[]; expiresAt?: Date }) {
    return toRow(await this.prisma.connection.update({ where: { id }, data, include }));
  }

  async end(id: string, at: Date) {
    await this.prisma.$transaction([
      this.prisma.connection.updateMany({
        where: { id, revokedAt: null },
        data: { revokedAt: at },
      }),
      this.prisma.connectionToken.deleteMany({ where: { connectionId: id } }),
    ]);
  }

  async endOthers(c: ConnectionRow, at: Date, db: Db = this.prisma) {
    const others = await db.connection.findMany({
      where: {
        userId: c.userId,
        clientId: c.clientId,
        scopeId: c.scopeId,
        id: { not: c.id },
        revokedAt: null,
      },
      select: { id: true },
    });
    const ids = others.map((o) => o.id);
    if (ids.length === 0) return;
    await db.connection.updateMany({ where: { id: { in: ids } }, data: { revokedAt: at } });
    await db.connectionToken.deleteMany({ where: { connectionId: { in: ids } } });
  }

  async addToken(token: NewToken, db: Db = this.prisma) {
    await db.connectionToken.create({ data: { id: randomUUID(), ...token } });
  }

  async findByToken(tokenHash: string, now: Date) {
    const token = await this.prisma.connectionToken.findFirst({
      where: {
        tokenHash,
        kind: { in: ['key', 'access'] },
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
        connection: live(now),
      },
      include: { connection: { include } },
    });
    return token && toRow(token.connection);
  }

  async touch(id: string, at: Date, notSince: Date) {
    await this.prisma.connection.updateMany({
      where: { id, OR: [{ lastUsedAt: null }, { lastUsedAt: { lt: notSince } }] },
      data: { lastUsedAt: at },
    });
  }

  async createClient(data: { name: string; redirectUris: string[]; secretHash?: string }) {
    return toClient(await this.prisma.oauthClient.create({ data }));
  }

  async findClient(id: string) {
    const client = await this.prisma.oauthClient.findUnique({ where: { id } });
    return client && toClient(client);
  }

  async createCode(data: NewCode) {
    await this.prisma.oauthCode.create({ data });
  }

  async findCode(codeHash: string): Promise<CodeRow | null> {
    const row = await this.prisma.oauthCode.findUnique({
      where: { codeHash },
      include: { client: true },
    });
    return row && { ...row, permissions: textList(row.permissions), client: toClient(row.client) };
  }

  async useCode(id: string, at: Date, db: Db = this.prisma) {
    const { count } = await db.oauthCode.updateMany({
      where: { id, usedAt: null },
      data: { usedAt: at },
    });
    return count === 1;
  }

  async codeBecame(id: string, connectionId: string, db: Db = this.prisma) {
    await db.oauthCode.update({ where: { id }, data: { connectionId } });
  }

  async addCall(data: NewCall) {
    await this.prisma.connectionCall.create({ data });
  }

  async findCalls(q: {
    scopeId: string;
    connectionId?: string;
    changes?: boolean;
    skip: number;
    take: number;
  }) {
    const where: Prisma.ConnectionCallWhereInput = {
      scopeId: q.scopeId,
      ...(q.connectionId ? { connectionId: q.connectionId } : {}),
      ...(q.changes === undefined ? {} : { method: q.changes ? { not: 'GET' } : 'GET' }),
    };
    const [rows, total] = await Promise.all([
      this.prisma.connectionCall.findMany({
        where,
        include: { connection: { select: { id: true, name: true } } },
        orderBy: [{ at: 'desc' }, { id: 'asc' }],
        skip: q.skip,
        take: q.take,
      }),
      this.prisma.connectionCall.count({ where }),
    ]);
    return { rows, total };
  }

  async tidy(before: Before) {
    const unused = { connections: { none: {} } };
    const gone = await this.prisma.$transaction([
      this.prisma.connectionCall.deleteMany({ where: { at: { lt: before.calls } } }),
      this.prisma.connectionToken.deleteMany({ where: { expiresAt: { lt: before.now } } }),
      this.prisma.oauthCode.deleteMany({ where: { expiresAt: { lt: before.unusedClients } } }),
      this.prisma.oauthClient.deleteMany({
        where: { ...unused, secretHash: null, createdAt: { lt: before.unusedClients } },
      }),
      this.prisma.oauthClient.deleteMany({
        where: {
          ...unused,
          secretHash: { not: null },
          createdAt: { lt: before.unusedSecretClients },
        },
      }),
    ]);
    return gone.reduce((n, g) => n + g.count, 0);
  }

  // @rawasi/nest-auth's refresh token store: a connection is its tokens' family.

  async insert(r: RefreshTokenRecord) {
    await this.prisma.connectionToken.create({
      data: {
        id: r.id,
        connectionId: r.familyId,
        kind: 'refresh',
        tokenHash: r.tokenHash,
        expiresAt: r.expiresAt,
      },
    });
  }

  async findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    const t = await this.prisma.connectionToken.findFirst({
      where: { tokenHash, kind: 'refresh' },
      include: { connection: { select: { userId: true, revokedAt: true } } },
    });
    return t
      ? {
          id: t.id,
          userId: t.connection.userId,
          familyId: t.connectionId,
          tokenHash: t.tokenHash,
          expiresAt: t.expiresAt!,
          usedAt: t.usedAt,
          revokedAt: t.connection.revokedAt,
        }
      : null;
  }

  async markUsed(id: string, usedAt: Date) {
    const { count } = await this.prisma.connectionToken.updateMany({
      where: { id, usedAt: null },
      data: { usedAt },
    });
    return count === 1;
  }

  revokeFamily(connectionId: string, at: Date) {
    return this.end(connectionId, at);
  }
}
