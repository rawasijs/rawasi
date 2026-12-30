import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import type { ListQuery, LookupQueryDto, SearchPaginationQueryDto } from '@rawasi/nest-common';
import { generateToken, hashToken } from '@rawasi/server';
import { paginated, permissionKey } from '@rawasi/shared';
import { CLOCK, type Clock } from '../../common/clock';
import { AppError, ERROR_CODES } from '../../common/error-codes';
import { CATALOG_BY_SECTION, sectionOf } from '../../common/permissions';
import { ENV, type Env } from '../../config/env';
import { PrismaService } from '../../database/prisma.service';
// rawasi:feature audit
import { AUDIT, type IAuditTrail } from '../audit/interfaces/audit-trail.interface';
import { connectionEntry } from './connection-dto';
// rawasi:end audit
import { addresses, serverName } from './addresses';
import { ApiRoutes } from './api-log/api-routes';
import { toDto } from './connection-dto';
import {
  CALL_DAYS,
  TOKEN_PREFIX,
  UNUSED_CLIENT_DAYS,
  UNUSED_SECRET_CLIENT_DAYS,
} from './connections.constants';
import type { ApiReferenceDto, ConnectionCallDto, ConnectionCallQueryDto } from './dto/api.dto';
import type {
  ConnectInfoDto,
  ConnectionDto,
  ConnectionMadeDto,
  CreateConnectionDto,
  UpdateConnectionDto,
} from './dto/connection.dto';
import {
  CONNECTIONS_REPOSITORY,
  type ConnectionRow,
  type Holder,
  type IConnectionsRepository,
} from './interfaces/connections.repository.interface';
import type { IConnectionsService } from './interfaces/connections.service.interface';
import { givableKeys } from './scope';

const DAY = 24 * 60 * 60 * 1000;
const unique = (keys: readonly string[]) => [...new Set(keys)].sort();

/**
 * The outside programs that work for the team (Claude, ChatGPT, Gemini, the company's own
 * systems). Each acts for one person, may do what they gave it, and never more than they may do
 * themselves today; what only a person may do (accounts, roles, connecting programs) is never given.
 */
@Injectable()
export class ConnectionsService implements IConnectionsService {
  constructor(
    @Inject(CONNECTIONS_REPOSITORY) private readonly connections: IConnectionsRepository,
    private readonly prisma: PrismaService,
    @Inject(ENV) private readonly env: Env,
    @Inject(CLOCK) private readonly now: Clock,
    private readonly routes: ApiRoutes,
    // rawasi:feature audit
    @Inject(AUDIT) private readonly audit: IAuditTrail,
    // rawasi:end audit
  ) {}

  async info(scopeId: string, me: Principal): Promise<ConnectInfoDto> {
    const mine = new Set((await this.connections.holder(me.userId, scopeId))?.permissions);
    return {
      url: addresses(this.env).mcp,
      name: serverName(this.env),
      grantable: CATALOG_BY_SECTION.map((r) => ({
        resource: r.resource,
        label: r.label,
        section: { key: sectionOf(r.resource).key, label: sectionOf(r.resource).label },
        keys: r.actions.map((a) => permissionKey(r.resource, a)).filter((k) => mine.has(k)),
      })).filter((r) => r.keys.length > 0),
    };
  }

  async list(scopeId: string, me: Principal, q: ListQuery<SearchPaginationQueryDto>) {
    const { rows, total } = await this.connections.findPage(
      { scopeId, search: q.search, skip: (q.page - 1) * q.limit, take: q.limit },
      this.now(),
    );
    const working = await this.connections.working(rows);
    return paginated<ConnectionDto>(
      rows.map((r) => toDto(r, me.userId, working.has(r.id))),
      total,
      q.page,
      q.limit,
    );
  }

  async lookup(scopeId: string, q: ListQuery<LookupQueryDto>) {
    const { rows, total } = await this.connections.lookup(
      {
        scopeId,
        search: q.search,
        skip: (q.page - 1) * q.limit,
        take: q.limit,
        ids: q.includeIds ?? [],
      },
      this.now(),
    );
    return paginated(rows, total, q.page, q.limit);
  }

  async get(scopeId: string, me: Principal, id: string): Promise<ConnectionDto> {
    return this.shown(await this.row(scopeId, id), me);
  }

  async calls(scopeId: string, q: ListQuery<ConnectionCallQueryDto>) {
    const { rows, total } = await this.connections.findCalls({
      scopeId,
      connectionId: q.connectionId,
      changes: q.changes,
      skip: (q.page - 1) * q.limit,
      take: q.limit,
    });
    return paginated<ConnectionCallDto>(
      rows.map((c) => ({
        id: c.id,
        connection: c.connection,
        method: c.method,
        path: c.path,
        resource: this.routes.resourceOf(c.method, c.path),
        recordId: c.recordId,
        changes: c.method !== 'GET',
        status: c.status,
        ok: c.status < 400,
        ms: c.ms,
        at: c.at,
      })),
      total,
      q.page,
      q.limit,
    );
  }

  reference(scopeId: string): ApiReferenceDto {
    return { url: addresses(this.env).api, routes: this.routes.list(givableKeys(scopeId)) };
  }

  openApi(scopeId: string) {
    return this.routes.openApi(addresses(this.env).issuer, givableKeys(scopeId));
  }

  async create(
    scopeId: string,
    me: Principal,
    dto: CreateConnectionDto,
  ): Promise<ConnectionMadeDto> {
    const { heldBy } = await this.granting(scopeId, me, dto.permissions);
    const token = generateToken(TOKEN_PREFIX);
    const expiresAt = dto.days ? new Date(this.now().getTime() + dto.days * DAY) : null;
    const row = await this.prisma.$transaction(async (tx) => {
      const made = await this.connections.create(
        {
          scopeId,
          heldBy,
          userId: me.userId,
          name: dto.name,
          kind: 'key',
          permissions: unique(dto.permissions),
          hint: token.slice(-4),
          expiresAt,
        },
        tx,
      );
      await this.connections.addToken(
        { connectionId: made.id, kind: 'key', tokenHash: hashToken(token), expiresAt },
        tx,
      );
      // rawasi:feature audit
      await this.audit.record(connectionEntry('created', null, made), tx);
      // rawasi:end audit
      return made;
    });
    return { ...toDto(row, me.userId, true), token };
  }

  async update(
    scopeId: string,
    me: Principal,
    id: string,
    dto: UpdateConnectionDto,
  ): Promise<ConnectionDto> {
    const before = await this.row(scopeId, id);
    const had = new Set(before.permissions);
    const more = (dto.permissions ?? []).filter((k) => !had.has(k));
    // Less is anyone's to say; more only its own person's, who answers for what it does.
    if (more.length > 0) {
      if (before.userId !== me.userId)
        throw AppError.forbidden(
          ERROR_CODES.CONNECTION_NOT_YOURS,
          'Only the person a program acts for may let it do more',
        );
      await this.granting(scopeId, me, more);
    }
    const after = await this.connections.update(id, {
      ...(dto.name !== undefined ? { name: dto.name } : {}),
      ...(dto.permissions !== undefined ? { permissions: unique(dto.permissions) } : {}),
    });
    // rawasi:feature audit
    await this.audit.record(connectionEntry('updated', before, after));
    // rawasi:end audit
    return this.shown(after, me);
  }

  async end(scopeId: string, id: string): Promise<void> {
    const row = await this.row(scopeId, id);
    await this.connections.end(row.id, this.now());
    // rawasi:feature audit
    await this.audit.record(connectionEntry('deleted', row, null));
    // rawasi:end audit
  }

  async granting(scopeId: string, me: Principal, permissions: readonly string[]): Promise<Holder> {
    const holder = await this.connections.holder(me.userId, scopeId);
    const refused = permissions.filter((k) => !holder?.permissions.includes(k));
    if (!holder || refused.length > 0)
      throw AppError.of(
        HttpStatus.BAD_REQUEST,
        ERROR_CODES.PERMISSION_NOT_GRANTABLE,
        'You cannot give a program these permissions',
        { field: 'permissions', meta: { permissions: refused } },
      );
    return holder;
  }

  tidy(): Promise<number> {
    const now = this.now();
    const before = (days: number) => new Date(now.getTime() - days * DAY);
    return this.connections.tidy({
      now,
      unusedClients: before(UNUSED_CLIENT_DAYS),
      unusedSecretClients: before(UNUSED_SECRET_CLIENT_DAYS),
      calls: before(CALL_DAYS),
    });
  }

  private async shown(row: ConnectionRow, me: Principal): Promise<ConnectionDto> {
    const working = await this.connections.working([row]);
    return toDto(row, me.userId, working.has(row.id));
  }

  private async row(scopeId: string, id: string): Promise<ConnectionRow> {
    const row = await this.connections.find(id, this.now(), scopeId);
    if (!row) throw AppError.notFound(ERROR_CODES.NOT_FOUND, 'Connection not found');
    return row;
  }
}
