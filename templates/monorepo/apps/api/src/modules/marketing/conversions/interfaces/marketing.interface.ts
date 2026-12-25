import type { SentSource } from '@rawasi/marketing';
import type { ConversionEvent } from '@rawasi/marketing/server';

/** Counts what marketing brings: inject with `@Inject(MARKETING)`, from any module. */
export const MARKETING = Symbol('MARKETING');

/** Something worth counting: someone asked, applied or paid. */
export interface Happening {
  event: ConversionEvent;
  /** The record it is: its resource (`cms-messages`, `bookings`) and its id. */
  entityType: string;
  entityId: string;
  /** Its number as people read it (`INV-2027-000001`). */
  reference?: string | null;
  /** What was paid, in halalas. */
  value?: number | null;
  /** When it happened, if not now. */
  happenedAt?: Date;
  /** Where the visitor came from, as the site sent it. */
  source?: SentSource | null;
  /** Whose call it was (`namedVisitor`), for the platforms that match by it. */
  visitor?: { ip?: string | null; userAgent?: string | null } | null;
  /** The page of the site it was sent from; left out, the one their visit began on. */
  pageId?: string | null;
  /** The id of an earlier record of the same person (a payment's booking): it came from there too. */
  from?: string | null;
}

/**
 * What a service says after its record is saved, never inside the transaction. Neither ever throws:
 * the record stands whether it was counted or not. Who the person is stays in the record itself: a
 * platform is told by the record's reader (`conversions/subjects.ts`).
 */
export interface IMarketing {
  /**
   * Someone asked, applied or paid: into the report, and told to the platforms connected. Said again
   * of the same record it only brings its number and value up to date (a refund).
   */
  happened(what: Happening): Promise<void>;
  /** It does not stand after all (a booking cancelled): out of the report. */
  undone(event: ConversionEvent, entityId: string): Promise<void>;
}
