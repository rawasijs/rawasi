// rawasi:feature marketing
import { readSource } from '@rawasi/marketing';
// rawasi:end marketing
import type { AskChat, ChatAnswer, SendChatRequest } from '@starter/api-types';

/** Why there is no answer: a word of `chat` in the site's words. */
export type ChatProblem = 'failed' | 'enough' | 'tooFast' | 'off';
export type ChatReply = { answer: ChatAnswer } | { problem: ChatProblem };

export const MAX_QUESTION = 1000;

const fields = (sent: unknown) =>
  (typeof sent === 'object' && sent !== null ? sent : {}) as Record<string, unknown>;
const text = (v: unknown, max: number) =>
  typeof v === 'string' && v.length > 0 && v.length <= max ? v : undefined;

/** The page it is written on, and the chat gone on with, by its token. */
function where(s: Record<string, unknown>) {
  const page = text(s.page, 300);
  const chatId = text(s.chatId, 36);
  const token = text(s.token, 100);
  return { ...(page ? { page } : {}), ...(chatId && token ? { chatId, token } : {}) };
}

/** What a browser sent, cut to what the API takes; null when it holds no question. */
export function readQuestion(sent: unknown): Omit<AskChat, 'locale'> | null {
  const s = fields(sent);
  const question = typeof s.text === 'string' ? s.text.trim() : '';
  if (!question || question.length > MAX_QUESTION) return null;
  return { text: question, ...where(s) };
}

/** Why a name and a mobile were not taken: what to correct, or that it failed. */
export type RequestProblem = 'name' | 'phone' | 'tooFast' | 'failed';
export type RequestReply = { id: string } | { problem: RequestProblem };

/** A name and a mobile as a browser sent them, cut to what the API takes; it says what is wrong. */
export function readRequest(sent: unknown): Omit<SendChatRequest, 'locale'> {
  const s = fields(sent);
  const typed = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const about = typed(s.about, 300);
  const website = typed(s.website, 200);
  return {
    name: typed(s.name, 100),
    phone: typed(s.phone, 30),
    ...(about ? { about } : {}),
    ...(website ? { website } : {}),
    ...where(s),
    // rawasi:feature marketing
    source: readSource(typeof s.source === 'string' ? s.source : ''),
    // rawasi:end marketing
  };
}

/** A line said in the chat. */
export interface Said {
  who: 'visitor' | 'assistant';
  text: string;
  /** What may be pressed instead of typing. */
  replies?: string[];
  /** Ask for a name and a mobile under it, with what is known of them. */
  contact?: ChatAnswer['contact'];
  /** Show the ways to reach a person under it. */
  handover?: boolean;
  /** Said once a request was sent. */
  isThanks?: boolean;
}

/** The chat as the tab remembers it: gone when the tab closes. */
export interface Kept {
  chatId?: string;
  token?: string;
  left?: number;
  /** The number of the request sent from it: asked once. */
  sent?: string;
  said: Said[];
}

const KEY = 'chat';
export const NOTHING_SAID: Kept = { said: [] };

export function rememberedChat(): Kept {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Kept | null;
    return kept && Array.isArray(kept.said) ? kept : NOTHING_SAID;
  } catch {
    return NOTHING_SAID;
  }
}

export function rememberChat(kept: Kept): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    // No storage: it lasts as long as the page.
  }
}

export type Line = { kind: 'text'; text: string } | { kind: 'list'; items: string[] };

/** An answer as paragraphs and lists: the model writes «- » before each item. */
export function linesOf(answer: string): Line[] {
  const lines: Line[] = [];
  for (const raw of answer.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const item = /^(?:[-•*]|\d+[.)])\s+(.+)$/.exec(line)?.[1];
    const last = lines.at(-1);
    if (item && last?.kind === 'list') last.items.push(item);
    else if (item) lines.push({ kind: 'list', items: [item] });
    // A heading it was told not to write is a line like any other.
    else lines.push({ kind: 'text', text: line.replace(/^#+\s+/, '') });
  }
  return lines;
}
