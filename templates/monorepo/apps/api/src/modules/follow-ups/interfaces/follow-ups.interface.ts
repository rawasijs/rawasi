/** Hands a record to the team to follow up: inject with `@Inject(FOLLOW_UPS)`, from any module. */
export const FOLLOW_UPS = Symbol('FOLLOW_UPS');

/**
 * What a service says of its own records, after the change is saved and never inside its
 * transaction. None of them throws: the record stands whether it is followed or not. How a kind of
 * record is read (who it is about, its page) is its entry in `subjects.ts`.
 */
export interface IFollowUps {
  /** Someone is to go back to it (a message came in, a booking was made): it waits for the team. */
  opened(entityType: string, entityId: string): Promise<void>;
  /** Nobody has to any more (it was paid, it was cancelled). */
  closed(entityType: string, entityId: string): Promise<void>;
  /** It was deleted: what was planned and written goes with it. */
  removed(entityType: string, entityId: string): Promise<void>;
}
