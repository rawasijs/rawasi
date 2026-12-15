/** Event name → payload type, declared once per project. */
export type EventMap = Record<string, unknown>;

export type Handler<P> = (payload: P) => Promise<void> | void;

export interface HandlerFailure {
  event: string;
  handler: string;
  error: unknown;
}

/**
 * In-process events for side effects (a task created → notify, log, recount). Handlers are
 * isolated: one failing never stops the others nor the code that emitted. Write handlers to be
 * idempotent, so the bus can be replaced by a queue later without changing them.
 */
export class EventBus<E extends EventMap> {
  private readonly handlers = new Map<keyof E, { name: string; fn: Handler<never> }[]>();

  constructor(private readonly onError: (failure: HandlerFailure) => void = () => undefined) {}

  /** Registers a handler; returns a function that removes it. */
  on<K extends keyof E>(
    event: K,
    handler: Handler<E[K]>,
    name = handler.name || 'anonymous',
  ): () => void {
    const list = this.handlers.get(event) ?? [];
    const entry = { name, fn: handler as Handler<never> };
    list.push(entry);
    this.handlers.set(event, list);
    return () => {
      const current = this.handlers.get(event) ?? [];
      this.handlers.set(
        event,
        current.filter((h) => h !== entry),
      );
    };
  }

  /** Runs every handler; resolves when all are done, with the failures (also sent to onError). */
  async emit<K extends keyof E>(event: K, payload: E[K]): Promise<HandlerFailure[]> {
    const list = this.handlers.get(event) ?? [];
    const failures: HandlerFailure[] = [];
    await Promise.all(
      list.map(async (h) => {
        try {
          await (h.fn as Handler<E[K]>)(payload);
        } catch (error) {
          const failure = { event: String(event), handler: h.name, error };
          failures.push(failure);
          this.onError(failure);
        }
      }),
    );
    return failures;
  }

  listenerCount(event: keyof E): number {
    return this.handlers.get(event)?.length ?? 0;
  }
}
