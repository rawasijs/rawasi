import { createHash } from 'node:crypto';

/** Where a problem was met: a request, a background job, a page of the web app, or the server itself. */
export const PROBLEM_SOURCES = ['api', 'job', 'web', 'backup', 'server'] as const;
export type ProblemSource = (typeof PROBLEM_SOURCES)[number];

/** What is kept of an error: never what the person sent, nor who they are. */
export interface ProblemData {
  /** The same for the same error in the same place, however often and whatever the values in it. */
  fingerprint: string;
  source: ProblemSource;
  /** `GET /api/v1/invoices/:id`, a job's name, a page's address. */
  place: string;
  /** The error's kind (`TypeError`), or a code of the server's own checks (`BACKUP_LATE`). */
  name: string;
  message: string;
  stack: string | null;
  requestId: string | null;
}

const MESSAGE_MAX = 500;
const STACK_LINES = 25;
const LINE_MAX = 300;

/** Emails, and numbers long enough to be a mobile's, a card's or an ID's, out of a text. */
export const withoutPeople = (text: string): string =>
  text
    .replace(/[^\s@"'<>()]+@[^\s@"'<>()]+\.[a-z]{2,}/gi, '…@…')
    .replace(/\+?\d[\d ()-]{6,}\d/g, '…');

/** An address with its ids out: `/users/4f0c…/edit` is `/users/:id/edit`. */
export const withoutIds = (path: string): string =>
  path
    .split(/[?#]/)[0]!
    .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, ':id')
    .replace(/\/\d+(?=\/|$)/g, '/:id')
    .slice(0, 200);

/**
 * An error's message as it may be kept. Prisma writes the whole query before what went wrong, with
 * the values in it: only its last paragraph is read.
 */
export function messageOf(error: unknown): string {
  const text = error instanceof Error ? error.message : typeof error === 'string' ? error : '';
  const last = text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .at(-1);
  return withoutPeople((last ?? '').replace(/\s+/g, ' ')).slice(0, MESSAGE_MAX) || 'unknown error';
}

/** Where it happened, line by line: the calls alone, without the message above them. */
export function callsOf(stack: string | undefined | null): string | null {
  const lines = (stack ?? '')
    .split('\n')
    .map((l) => l.trim())
    // `at fn (file:1:2)` in Node and Chrome, `fn@file:1:2` in Firefox and Safari.
    .filter((l) => /^at /.test(l) || /@.+:\d+:\d+$/.test(l))
    .map((l) => l.replaceAll(process.cwd(), '').slice(0, LINE_MAX));
  return lines.length > 0 ? lines.slice(0, STACK_LINES).join('\n') : null;
}

/** The call in the app's own code, not in a package: without its line, which every release moves. */
const ownCall = (calls: string | null) =>
  calls
    ?.split('\n')
    .find((l) => !l.includes('node_modules') && !l.includes('node:'))
    ?.replace(/:\d+:\d+\)?$/, '') ?? '';

/** A message with what changes from one time to the next out of it. */
const shape = (message: string) =>
  message
    .replace(/(["'`«]).*?["'`»]/g, '$1')
    .replace(/[0-9a-f]{8,}/gi, '#')
    .replace(/\d+/g, '#');

export function problemOf(
  source: ProblemSource,
  place: string,
  error: unknown,
  requestId: string | null = null,
): ProblemData {
  const e = error instanceof Error ? error : undefined;
  const name = (e?.name ?? 'Error').slice(0, 100);
  const message = messageOf(error);
  const stack = callsOf(e?.stack);
  return {
    // A bundle's calls change with every release: a page's error is known by its message.
    fingerprint: fingerprint(
      source,
      place,
      name,
      shape(message),
      source === 'web' ? '' : ownCall(stack),
    ),
    source,
    place: place.slice(0, 200),
    name,
    message,
    stack,
    requestId,
  };
}

/** One of the server's own checks: known by its code, and worded in the apps. */
export const serverProblem = (source: 'backup' | 'server', code: string): ProblemData => ({
  fingerprint: fingerprint(source, code),
  source,
  place: source,
  name: code,
  message: code,
  stack: null,
  requestId: null,
});

const fingerprint = (...parts: string[]) =>
  createHash('sha256').update(parts.join('\n')).digest('hex');
