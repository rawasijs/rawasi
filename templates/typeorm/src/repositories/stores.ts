import type { DataSource, EntityManager } from 'typeorm';
import { IsNull } from 'typeorm';
import type { AuditEntry, AuditStore } from '@rawasi/audit';
import type { OutboxEvent, OutboxStore } from '@rawasi/events';
import type { OtpRecord, OtpStore, RefreshTokenRecord, RefreshTokenStore } from '@rawasi/nest-auth';
import type {
  DeliveryLog,
  DeliveryRecord,
  InAppMessage,
  InAppStore,
  SendReceipt,
} from '@rawasi/notify';
import type { SettingsStore } from '@rawasi/settings';
import type { ZatcaUnitRecord, ZatcaUnitStore } from '@rawasi/zatca';
import {
  asJson,
  AuditLogEntity,
  NotificationDeliveryEntity,
  NotificationEntity,
  OtpChallengeEntity,
  OutboxEventEntity,
  RefreshTokenEntity,
  SettingEntity,
  ZatcaUnitEntity,
} from '../entities';

/** Every repository takes the DataSource, and each write accepts a transaction's EntityManager. */
const em = (ds: DataSource, tx?: EntityManager) => tx ?? ds.manager;

export class TypeOrmAuditStore implements AuditStore<EntityManager> {
  constructor(private readonly ds: DataSource) {}

  async insert(entries: readonly AuditEntry[], tx?: EntityManager): Promise<void> {
    await em(this.ds, tx).insert(
      AuditLogEntity,
      entries.map((e) => ({
        id: e.id,
        entityType: e.entityType,
        entityId: e.entityId,
        action: e.action,
        description: e.description ?? null,
        changes: asJson(e.changes) ?? [],
        snapshot: asJson(e.snapshot),
        actorType: e.actor.type,
        actorId: e.actor.id,
        onBehalfOf: e.actor.onBehalfOf ?? null,
        scopeId: e.scopeId ?? null,
        requestId: e.requestId ?? null,
        ip: e.ip ?? null,
        metadata: asJson(e.metadata),
        at: e.at,
      })),
    );
  }

  history(entityType: string, entityId: string, take = 20) {
    return this.ds.manager.find(AuditLogEntity, {
      where: { entityType: entityType.toLowerCase(), entityId },
      order: { at: 'DESC', id: 'DESC' },
      take,
    });
  }
}

export class TypeOrmInAppNotifications implements InAppStore {
  constructor(private readonly ds: DataSource) {}

  async create(m: InAppMessage): Promise<SendReceipt> {
    const row = await this.ds.manager.save(NotificationEntity, {
      userId: m.userId,
      templateKey: m.templateKey,
      title: m.title,
      body: m.body,
      link: m.link ?? null,
      data: asJson(m.data),
    });
    return { providerMessageId: row.id };
  }

  async list(userId: string, page: number, limit: number) {
    const repo = this.ds.getRepository(NotificationEntity);
    const [[data, total], unread] = await Promise.all([
      repo.findAndCount({
        where: { userId },
        order: { createdAt: 'DESC', id: 'DESC' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      repo.count({ where: { userId, readAt: IsNull() } }),
    ]);
    return { data, total, unread };
  }

  async markRead(userId: string, ids: readonly string[] | 'all', at: Date): Promise<number> {
    const q = this.ds
      .createQueryBuilder()
      .update(NotificationEntity)
      .set({ readAt: at })
      .where('user_id = :userId AND read_at IS NULL', { userId });
    if (ids !== 'all')
      q.andWhere('id IN (:...ids)', {
        ids: ids.length ? [...ids] : ['00000000-0000-0000-0000-000000000000'],
      });
    return (await q.execute()).affected ?? 0;
  }
}

export class TypeOrmDeliveryLog implements DeliveryLog {
  constructor(private readonly ds: DataSource) {}

  async record(e: DeliveryRecord): Promise<void> {
    await this.ds.manager.insert(NotificationDeliveryEntity, {
      channel: e.channel,
      templateKey: e.templateKey,
      recipient: e.recipient,
      provider: e.provider,
      status: e.status,
      reason: e.reason ?? null,
      retriable: e.retriable ?? null,
      providerMessageId: e.providerMessageId ?? null,
      subjectType: e.subjectType ?? null,
      subjectId: e.subjectId ?? null,
      at: e.at,
    });
  }

  /** What was sent about one record, newest first: for that record's page. */
  async forSubject(type: string, id: string, limit: number): Promise<DeliveryRecord[]> {
    const rows = await this.ds.manager.find(NotificationDeliveryEntity, {
      where: { subjectType: type, subjectId: id },
      order: { at: 'DESC', id: 'DESC' },
      take: limit,
    });
    return rows.map((r) => ({
      channel: r.channel as DeliveryRecord['channel'],
      templateKey: r.templateKey,
      recipient: r.recipient,
      provider: r.provider,
      status: r.status as DeliveryRecord['status'],
      ...(r.reason ? { reason: r.reason } : {}),
      ...(r.retriable !== null ? { retriable: r.retriable } : {}),
      providerMessageId: r.providerMessageId,
      at: r.at,
      subjectType: type,
      subjectId: id,
    }));
  }
}

const LEASE_SECONDS = 60;
type OutboxRow = {
  id: string;
  name: string;
  payload: unknown;
  aggregate_id: string | null;
  created_at: Date;
  attempts: number;
  next_attempt_at: Date | null;
  status: string;
  last_error: string | null;
};

export class TypeOrmOutboxStore implements OutboxStore<EntityManager> {
  constructor(private readonly ds: DataSource) {}

  async insert(events: readonly OutboxEvent[], tx?: EntityManager): Promise<void> {
    await em(this.ds, tx).insert(
      OutboxEventEntity,
      events.map((e) => ({
        id: e.id,
        name: e.name,
        payload: asJson(e.payload) ?? {},
        aggregateId: e.aggregateId ?? null,
        createdAt: e.createdAt,
        attempts: e.attempts,
        nextAttemptAt: e.nextAttemptAt,
        status: e.status,
      })),
    );
  }

  /** Takes due events under a short lease; `SKIP LOCKED` keeps two relays from taking the same row. */
  async claimDue(limit: number, now: Date): Promise<OutboxEvent[]> {
    const lease = new Date(now.getTime() + LEASE_SECONDS * 1000);
    const [rows] = await this.ds.query<[OutboxRow[], number]>(
      `UPDATE outbox_events SET locked_until = $1
       WHERE id IN (
         SELECT id FROM outbox_events
         WHERE status = 'pending' AND next_attempt_at <= $2 AND (locked_until IS NULL OR locked_until < $2)
         ORDER BY next_attempt_at, id LIMIT $3 FOR UPDATE SKIP LOCKED)
       RETURNING id, name, payload, aggregate_id, created_at, attempts, next_attempt_at, status, last_error`,
      [lease, now, limit],
    );
    return rows.map((r) => ({
      id: r.id,
      name: r.name,
      payload: r.payload,
      ...(r.aggregate_id ? { aggregateId: r.aggregate_id } : {}),
      createdAt: r.created_at,
      attempts: r.attempts,
      nextAttemptAt: r.next_attempt_at,
      status: r.status as OutboxEvent['status'],
      ...(r.last_error ? { lastError: r.last_error } : {}),
    }));
  }

  async markPublished(id: string): Promise<void> {
    await this.ds.manager.update(
      OutboxEventEntity,
      { id },
      { status: 'published', nextAttemptAt: null, lockedUntil: null },
    );
  }

  async markFailed(
    id: string,
    u: {
      attempts: number;
      nextAttemptAt: Date | null;
      status: 'pending' | 'dead';
      lastError: string;
    },
  ): Promise<void> {
    await this.ds.manager.update(OutboxEventEntity, { id }, { ...u, lockedUntil: null });
  }
}

export class TypeOrmSettingsStore implements SettingsStore {
  constructor(private readonly ds: DataSource) {}

  async get(key: string, scopeId: string | null): Promise<string | null> {
    return (
      (await this.ds.manager.findOne(SettingEntity, { where: { key, scope: scopeId ?? '' } }))
        ?.value ?? null
    );
  }

  async set(
    key: string,
    scopeId: string | null,
    json: string,
    updatedBy: string | null,
  ): Promise<void> {
    await this.ds.manager.upsert(
      SettingEntity,
      { key, scope: scopeId ?? '', value: json, updatedBy },
      ['key', 'scope'],
    );
  }

  async remove(key: string, scopeId: string | null): Promise<void> {
    await this.ds.manager.delete(SettingEntity, { key, scope: scopeId ?? '' });
  }
}

export class TypeOrmRefreshTokenStore implements RefreshTokenStore {
  constructor(private readonly ds: DataSource) {}

  async insert(r: RefreshTokenRecord): Promise<void> {
    await this.ds.manager.insert(RefreshTokenEntity, r);
  }

  findByHash(tokenHash: string): Promise<RefreshTokenRecord | null> {
    return this.ds.manager.findOne(RefreshTokenEntity, {
      where: { tokenHash },
      select: ['id', 'userId', 'familyId', 'tokenHash', 'expiresAt', 'usedAt', 'revokedAt'],
    });
  }

  async markUsed(id: string, usedAt: Date): Promise<boolean> {
    return (
      ((await this.ds.manager.update(RefreshTokenEntity, { id, usedAt: IsNull() }, { usedAt }))
        .affected ?? 0) === 1
    );
  }

  async revokeFamily(familyId: string, revokedAt: Date): Promise<void> {
    await this.ds.manager.update(
      RefreshTokenEntity,
      { familyId, revokedAt: IsNull() },
      { revokedAt },
    );
  }
}

export class TypeOrmOtpStore implements OtpStore {
  constructor(private readonly ds: DataSource) {}

  async insert(r: OtpRecord): Promise<void> {
    await this.ds.manager.insert(OtpChallengeEntity, r);
  }

  findLatest(destination: string, purpose: string): Promise<OtpRecord | null> {
    return this.ds.manager.findOne(OtpChallengeEntity, {
      where: { destination, purpose, consumedAt: IsNull() },
      order: { createdAt: 'DESC', id: 'DESC' },
    });
  }

  async incrementAttempts(id: string): Promise<number> {
    const [rows] = await this.ds.query<[{ attempts: number }[], number]>(
      `UPDATE otp_challenges SET attempts = attempts + 1 WHERE id = $1 RETURNING attempts`,
      [id],
    );
    return rows[0]?.attempts ?? 0;
  }

  async consume(id: string, at: Date): Promise<boolean> {
    return (
      ((
        await this.ds.manager.update(
          OtpChallengeEntity,
          { id, consumedAt: IsNull() },
          { consumedAt: at },
        )
      ).affected ?? 0) === 1
    );
  }

  countSince(destination: string, since: Date): Promise<number> {
    return this.ds
      .getRepository(OtpChallengeEntity)
      .createQueryBuilder('o')
      .where('o.destination = :destination AND o.created_at >= :since', { destination, since })
      .getCount();
  }
}

/** Implements `@rawasi/zatca`'s unit store: one row per solution unit, its secrets already sealed. */
export class TypeOrmZatcaUnitStore implements ZatcaUnitStore {
  constructor(private readonly ds: DataSource) {}

  async load(unitId: string): Promise<ZatcaUnitRecord | null> {
    const row = await this.ds.manager.findOne(ZatcaUnitEntity, { where: { id: unitId } });
    return row ? row.record : null;
  }

  async save(unitId: string, record: ZatcaUnitRecord): Promise<void> {
    await this.ds.manager.upsert(ZatcaUnitEntity, { id: unitId, record }, ['id']);
  }
}
