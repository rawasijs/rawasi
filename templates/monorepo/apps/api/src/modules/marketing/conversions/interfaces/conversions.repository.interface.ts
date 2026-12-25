import type { Attribution } from '@rawasi/marketing';
import type { Conversion, ConversionEvent } from '@rawasi/marketing/server';
import type { Locale } from '@rawasi/shared';
import type { Db } from '../../../../database/prisma.service';

export const CONVERSIONS_REPOSITORY = Symbol('CONVERSIONS_REPOSITORY');

/** What is counted once: a record, by what happened to it. */
export interface NewConversion {
  event: ConversionEvent;
  entityType: string;
  entityId: string;
  reference: string | null;
  value: number | null;
  pageId: string | null;
  attribution: Attribution;
  /** The campaign its advert named, as campaigns are compared (`campaignKey`). */
  campaign: string;
  /** The day it counts in, in Riyadh. */
  day: string;
  happenedAt: Date;
}

export interface ConversionRow extends Omit<NewConversion, 'campaign' | 'day'> {
  id: string;
}

/** Who a record is about, and what else its reader says of it. */
export type ConversionSubject = Pick<Conversion, 'name' | 'phone' | 'email' | 'details'>;

export interface IConversionsRepository {
  find(event: ConversionEvent, entityId: string, db?: Db): Promise<ConversionRow | null>;
  findById(id: string, db?: Db): Promise<ConversionRow | null>;
  /** The first thing counted of a record: where whoever it is about came from. */
  firstOf(entityId: string, db?: Db): Promise<ConversionRow | null>;
  /** Null when it was counted in the meantime. */
  create(data: NewConversion, db?: Db): Promise<{ id: string } | null>;
  update(
    id: string,
    data: { reference?: string | null; value?: number | null },
    db?: Db,
  ): Promise<void>;
  remove(event: ConversionEvent, entityId: string, db?: Db): Promise<void>;
  /** The page of the CMS at an address, if one is there; `slug` null: the one the home shows. */
  pageAt(locale: Locale, slug: string | null, db?: Db): Promise<string | null>;
  /** Null when the record is gone. */
  subject(entityType: string, entityId: string, db?: Db): Promise<ConversionSubject | null>;
}
