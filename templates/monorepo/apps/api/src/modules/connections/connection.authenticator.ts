import { Inject, Injectable } from '@nestjs/common';
import type { ApiKeyAuthenticator, Principal } from '@rawasi/nest-auth';
import { hashToken } from '@rawasi/server';
import { CLOCK, type Clock } from '../../common/clock';
import { TOUCH_SECONDS } from './connections.constants';
import {
  CONNECTIONS_REPOSITORY,
  type IConnectionsRepository,
} from './interfaces/connections.repository.interface';
// rawasi:feature organizations
import { STAFF_SCOPE } from './scope';
// rawasi:end organizations

/**
 * Who a program's token stands for, on every request: its connection, still on, with what it was
 * given and its person may still do there today. Never the administrator's «everything», nor what
 * only a person may do.
 * rawasi:feature organizations
 * An organization's is bound to it (`claims.organizationId`): it acts in no other.
 * rawasi:end organizations
 */
@Injectable()
export class ConnectionAuthenticator implements ApiKeyAuthenticator {
  constructor(
    @Inject(CONNECTIONS_REPOSITORY) private readonly connections: IConnectionsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  async authenticate(rawKey: string): Promise<Principal | null> {
    const now = this.now();
    const connection = await this.connections.findByToken(hashToken(rawKey), now);
    if (!connection) return null;
    const { id, userId, scopeId } = connection;
    const holder = await this.connections.holder(userId, scopeId);
    if (!holder || holder.heldBy !== connection.heldBy) return null;
    await this.connections.touch(id, now, new Date(now.getTime() - TOUCH_SECONDS * 1000));
    const held = new Set(holder.permissions);
    return {
      type: 'api-key',
      id,
      userId,
      permissions: connection.permissions.filter((k) => held.has(k)),
      claims: {
        connectionScope: scopeId,
        // rawasi:feature organizations
        ...(scopeId === STAFF_SCOPE ? {} : { organizationId: scopeId }),
        // rawasi:end organizations
      },
    };
  }
}
