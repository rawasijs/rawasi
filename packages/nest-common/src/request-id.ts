import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const REQUEST_ID_HEADER = 'x-request-id';

/** A caller's id is kept only when it is short and plain, so it is safe in logs and headers. */
const SAFE_ID = /^[A-Za-z0-9._:-]{8,128}$/;

export type RequestWithId = IncomingMessage & { id?: string };

/**
 * Express/Nest middleware: every request gets an id (the caller's `x-request-id` when it is safe,
 * else a new UUID), on `req.id` and echoed in the response header. The error filter and the
 * logger read `req.id`, and outgoing calls pass it on.
 */
export function requestIdMiddleware() {
  return (req: RequestWithId, res: ServerResponse, next: () => void): void => {
    const incoming = req.headers[REQUEST_ID_HEADER];
    const candidate = Array.isArray(incoming) ? incoming[0] : incoming;
    const id = candidate && SAFE_ID.test(candidate) ? candidate : randomUUID();
    req.id = id;
    res.setHeader(REQUEST_ID_HEADER, id);
    next();
  };
}
