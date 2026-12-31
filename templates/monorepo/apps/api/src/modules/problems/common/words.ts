import type { Locale } from '@rawasi/shared';
import type { ProblemSource } from './problem-of';
import { SERVER_PROBLEMS, type ServerProblem } from './server-health';

/** What the server's own checks found, in the email's words (the web app has its own). */
const SERVER_WORDS: Record<ServerProblem, Record<Locale, string>> = {
  BACKUP_MISSING: { ar: 'لا نسخة احتياطية بعد', en: 'There is no backup yet' },
  BACKUP_LATE: {
    ar: 'لم تؤخذ نسخة احتياطية منذ أكثر من يوم',
    en: 'No backup was taken for more than a day',
  },
  BACKUP_DATABASE: {
    ar: 'تعذّر نسخ قاعدة البيانات احتياطيًا',
    en: 'The database could not be backed up',
  },
  BACKUP_FILES: { ar: 'تعذّر نسخ الملفات احتياطيًا', en: 'The files could not be backed up' },
  BACKUP_RESTORE: {
    ar: 'جُرّبت استعادة النسخة الاحتياطية فلم تنجح',
    en: 'The backup was tried, and could not be restored',
  },
  BACKUP_OFFSITE: {
    ar: 'لم تخرج النسخة الاحتياطية إلى خارج السيرفر',
    en: 'The backup was not copied off the server',
  },
  DISK_LOW: { ar: 'قرص السيرفر قارب الامتلاء', en: 'The server’s disk is nearly full' },
};
const PLACES: Record<ProblemSource, Record<Locale, string>> = {
  api: { ar: 'طلب', en: 'Request' },
  job: { ar: 'مهمة في الخلفية', en: 'Background job' },
  web: { ar: 'صفحة', en: 'Page' },
  backup: { ar: 'النسخ الاحتياطي', en: 'Backups' },
  server: { ar: 'السيرفر', en: 'Server' },
};

export interface Named {
  source: string;
  place: string;
  name: string;
  message: string;
}

const isServerProblem = (name: string): name is ServerProblem => name in SERVER_PROBLEMS;

export const whatOf = (p: Named, locale: Locale): string =>
  isServerProblem(p.name) ? SERVER_WORDS[p.name][locale] : `${p.name}: ${p.message}`;

export function whereOf(p: Named, locale: Locale): string {
  const kind = PLACES[p.source as ProblemSource]?.[locale] ?? p.source;
  return isServerProblem(p.name) ? kind : `${kind} ${p.place}`;
}
