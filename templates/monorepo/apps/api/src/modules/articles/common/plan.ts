import { addCivilDays, businessInstant, businessToday, civilWeekday } from '@rawasi/shared';

export const ARTICLE_MODES = ['approve', 'automatic'] as const;
export type ArticleMode = (typeof ARTICLE_MODES)[number];
export const ARTICLE_LANGUAGES = ['ar', 'en', 'both'] as const;
export type ArticleLanguage = (typeof ARTICLE_LANGUAGES)[number];
export const ARTICLE_LENGTHS = ['short', 'medium', 'long'] as const;
export type ArticleLength = (typeof ARTICLE_LENGTHS)[number];

/** Words asked for, and the fewest it is published with unseen. */
export const WORDS: Record<ArticleLength, { from: number; to: number; least: number }> = {
  short: { from: 400, to: 550, least: 280 },
  medium: { from: 700, to: 900, least: 480 },
  long: { from: 1100, to: 1400, least: 750 },
};

/** The most the plan writes in a day: many thin articles hurt a site in search. */
export const MOST_PLANNED = 3;
/** The most asked for in a day by hand, those written again too: what a stuck finger may spend. */
export const MOST_ASKED = 15;

export interface PlanSettings {
  mode: ArticleMode;
  days: number[];
  hour: number;
  perDay: number;
  language: ArticleLanguage;
  length: ArticleLength;
  instructions: string;
  never: string[];
  tags: string[];
  /** The site's pages it takes ideas from, an article each, as the team picked them. */
  pageIds: string[];
  categoryId: string | null;
  categoryEnId: string | null;
  authorId: string | null;
}

/** Until the team saves one: nothing by itself (no days), and each it is asked for waits for approval. */
export const USUAL_PLAN: PlanSettings = {
  mode: 'approve',
  days: [],
  hour: 9,
  perDay: 1,
  language: 'ar',
  length: 'medium',
  instructions: '',
  never: [],
  tags: [],
  pageIds: [],
  categoryId: null,
  categoryEnId: null,
  authorId: null,
};

const HOUR_MS = 3_600_000;
const instant = (day: string, hour: number) =>
  new Date(businessInstant(day, `${String(hour).padStart(2, '0')}:00`));

/** The day to write for now, or null: not one of its days, or before its hour. */
export function dayDue(plan: Pick<PlanSettings, 'days' | 'hour'>, now: Date): string | null {
  const today = businessToday(now);
  return plan.days.includes(civilWeekday(today)) && now >= instant(today, plan.hour) ? today : null;
}

/** When it writes next; null when it never does. `done`: today's are all there. */
export function nextAt(
  plan: Pick<PlanSettings, 'days' | 'hour'>,
  now: Date,
  done: boolean,
): Date | null {
  const today = businessToday(now);
  for (let ahead = done ? 1 : 0; ahead <= 7; ahead += 1) {
    const day = addCivilDays(today, ahead);
    if (!plan.days.includes(civilWeekday(day))) continue;
    const at = instant(day, plan.hour);
    // Past its hour, the day's are written at the next turn of the clock.
    return at > now ? at : new Date((Math.floor(now.getTime() / HOUR_MS) + 1) * HOUR_MS);
  }
  return null;
}
