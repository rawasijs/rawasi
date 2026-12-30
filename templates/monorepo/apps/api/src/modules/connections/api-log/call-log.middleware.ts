import type { ServerResponse } from 'node:http';
import { Inject, Injectable, Logger, type NestMiddleware } from '@nestjs/common';
import type { Principal } from '@rawasi/nest-auth';
import { CLOCK, type Clock } from '../../../common/clock';
import {
  CONNECTIONS_REPOSITORY,
  type IConnectionsRepository,
} from '../interfaces/connections.repository.interface';

interface Call {
  method: string;
  user?: Principal;
  params?: Record<string, string | string[] | undefined>;
  route?: { path?: unknown };
}

/** The programs' own door: what they do through it is a call to another route, logged there. */
const DOOR = /\/(mcp|oauth)(\/|$)/;
/** Only an id of ours is kept of a call's address: anything else in it may be somebody's own. */
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/**
 * Keeps what each connected program asked for: the route, the record and the outcome, never the
 * contents. An AI's tool is a call to its route, so both kinds of program are here.
 */
@Injectable()
export class CallLogMiddleware implements NestMiddleware<Call, ServerResponse> {
  private readonly logger = new Logger(CallLogMiddleware.name);

  constructor(
    @Inject(CONNECTIONS_REPOSITORY) private readonly connections: IConnectionsRepository,
    @Inject(CLOCK) private readonly now: Clock,
  ) {}

  use(req: Call, res: ServerResponse, next: () => void): void {
    const at = this.now();
    res.once('finish', () => {
      // Who called is known once the guards have answered.
      const me = req.user;
      const pattern = req.route?.path;
      const scopeId = me?.claims?.connectionScope;
      if (me?.type !== 'api-key' || typeof scopeId !== 'string') return;
      if (typeof pattern !== 'string' || DOOR.test(pattern)) return;
      const id = req.params?.id;
      this.connections
        .addCall({
          connectionId: me.id,
          scopeId,
          method: req.method,
          path: pattern.replace(/:(\w+)/g, '{$1}'),
          recordId: typeof id === 'string' && UUID.test(id) ? id : null,
          status: res.statusCode,
          ms: Math.max(0, this.now().getTime() - at.getTime()),
          at,
        })
        .catch((e: unknown) =>
          this.logger.warn(`Call not logged: ${e instanceof Error ? e.name : 'unknown'}`),
        );
    });
    next();
  }
}
