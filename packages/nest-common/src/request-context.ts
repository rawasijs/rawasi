import { AsyncLocalStorage } from 'node:async_hooks';
import type { ServerResponse } from 'node:http';
import type { RequestWithId } from './request-id';

/** Who is acting: a person, an API key acting for its maker, or the system (jobs, seeds). */
export interface Actor {
  type: 'user' | 'api-key' | 'system';
  id: string;
  /** For an API key: the person it acts for. */
  onBehalfOf?: string;
}

export interface RequestContext {
  requestId: string;
  actor?: Actor;
  /** Anything else a project wants to carry for the request (tenant, locale). */
  values: Map<string, unknown>;
}

const storage = new AsyncLocalStorage<RequestContext>();

/**
 * Starts a context for each request, after `requestIdMiddleware`. Audit logs, the logger and
 * outgoing calls read it with `currentContext()` instead of passing the request around.
 */
export function requestContextMiddleware() {
  return (req: RequestWithId, _res: ServerResponse, next: () => void): void => {
    storage.run({ requestId: req.id ?? '', values: new Map() }, next);
  };
}

/** Runs work outside HTTP (a job, a seed) with its own context. */
export function runWithContext<T>(context: Partial<RequestContext>, fn: () => T): T {
  return storage.run(
    {
      requestId: context.requestId ?? '',
      actor: context.actor,
      values: context.values ?? new Map<string, unknown>(),
    },
    fn,
  );
}

export function currentContext(): RequestContext | undefined {
  return storage.getStore();
}

/** Set by the auth guard once it knows who is calling. */
export function setActor(actor: Actor): void {
  const ctx = storage.getStore();
  if (ctx) ctx.actor = actor;
}

export function currentActor(): Actor | undefined {
  return storage.getStore()?.actor;
}
