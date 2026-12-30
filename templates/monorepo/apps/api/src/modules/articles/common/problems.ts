import { HttpStatus } from '@nestjs/common';
import type { Localized } from '@rawasi/shared';
import { AppError, ERROR_CODES } from '../../../common/error-codes';
import { OUTSIDE_PROBLEMS } from '../../../common/outside';

/** Why an article was not written, in the words the people who run it are told. */
export const PROBLEM_WORDS = {
  AI_OFF: {
    ar: 'لم يُختر نموذج للذكاء الاصطناعي. اختره من «نموذج الذكاء الاصطناعي» في الإعدادات.',
    en: 'No AI model is chosen. Choose one in the settings.',
  },
  AI_LIMIT_REACHED: {
    ar: 'بلغ الإنفاق حد هذا الشهر. ارفع الحد من «استهلاك الذكاء الاصطناعي» أو انتظر أول الشهر.',
    en: 'This month’s spending limit was reached. Raise it, or wait for the month to start.',
  },
  AI_KEY_REFUSED: {
    ar: 'رفضت الشركة مفتاح النموذج. راجعه في «نموذج الذكاء الاصطناعي».',
    en: 'The provider refused the model’s key. Check it in the model’s settings.',
  },
  AI_PROVIDER_ERROR: {
    ar: 'لم يرد النموذج بعد عدة محاولات.',
    en: 'The model did not answer after several tries.',
  },
  NO_IDEAS: {
    ar: 'انتهت الموضوعات الجديدة في مصادرك. أضف مصدرًا أو موضوعات أو صفحات.',
    en: 'Your sources have no new topics left. Add a source, topics or pages.',
  },
  SOURCE_UNREADABLE: {
    ar: 'تعذّرت قراءة صفحة المصدر.',
    en: 'The source’s page could not be read.',
  },
  NOT_WRITTEN: {
    ar: 'لم يسلّم النموذج مقالة مكتملة.',
    en: 'The model did not hand over a whole article.',
  },
  STOPPED: { ar: 'توقفت الكتابة قبل أن تكتمل.', en: 'The writing stopped before it was done.' },
} as const satisfies Record<string, Localized>;

export type ArticleProblem = keyof typeof PROBLEM_WORDS;
export const ARTICLE_PROBLEMS = Object.keys(PROBLEM_WORDS) as ArticleProblem[];

/** What may be wrong with a source: how its address answered, or that nothing in it is new. */
export const SOURCE_PROBLEMS = [...OUTSIDE_PROBLEMS, 'NOTHING_NEW'] as const;
export type SourceProblem = (typeof SOURCE_PROBLEMS)[number];

/** Ends the writing with its reason. */
export class ArticleError extends Error {
  constructor(readonly problem: ArticleProblem) {
    super(problem);
    this.name = 'ArticleError';
  }
}

/** The reason in an error; null for one nobody foresaw. */
export function problemOf(e: unknown): ArticleProblem | null {
  if (e instanceof ArticleError) return e.problem;
  const item = e instanceof AppError ? e.items[0] : undefined;
  switch (item?.code) {
    case ERROR_CODES.AI_DISABLED:
      return 'AI_OFF';
    case ERROR_CODES.AI_LIMIT_REACHED:
      return 'AI_LIMIT_REACHED';
    case ERROR_CODES.AI_PROVIDER_ERROR:
      return [401, 403].includes(Number(item.meta?.status))
        ? 'AI_KEY_REFUSED'
        : 'AI_PROVIDER_ERROR';
    default:
      return null;
  }
}

/** Why the model may not be asked now. */
export const BLOCKED = ['off', 'limit'] as const;
export type AiBlocked = (typeof BLOCKED)[number];

/** The same, from how the model stands for the articles (`AiCalls.status`). */
export const blockedNow = (s: { enabled: boolean; spent: boolean }): AiBlocked | null =>
  !s.enabled ? 'off' : s.spent ? 'limit' : null;

const REFUSALS = {
  off: ['AI_DISABLED', 'AI_OFF', HttpStatus.SERVICE_UNAVAILABLE],
  limit: ['AI_LIMIT_REACHED', 'AI_LIMIT_REACHED', HttpStatus.TOO_MANY_REQUESTS],
} as const satisfies Record<AiBlocked, readonly [string, ArticleProblem, HttpStatus]>;

/** Why the model may not be asked now, as an error. */
export const refusal = (blocked: AiBlocked) => {
  const [code, problem, status] = REFUSALS[blocked];
  return AppError.of(status, ERROR_CODES[code], PROBLEM_WORDS[problem].en);
};
