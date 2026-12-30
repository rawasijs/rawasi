import { isHttpError } from '@rawasi/http';
import type { Route } from './+types/chat';
import { siteApi } from '../lib/api.server';
import { CACHE } from '../lib/cache';
import { readQuestion, type ChatProblem, type ChatReply } from '../lib/chat';

/** The model looks things up before it answers. */
const ANSWER_MS = 60_000;

const PROBLEMS: Record<string, ChatProblem> = {
  CHAT_ENOUGH: 'enough',
  RATE_LIMITED: 'tooFast',
  CHAT_OFF: 'off',
  AI_DISABLED: 'off',
  AI_LIMIT_REACHED: 'off',
};

const localeOf = (url: URL) => (url.searchParams.get('locale') === 'en' ? 'en' : 'ar');

/** `GET /chat/live`: the chat as the team set it, or none. Asked by the browser, not the page. */
export async function loader({ url }: Route.LoaderArgs) {
  const locale = localeOf(url);
  // One the API did not give is none: the page is whole without it.
  const status = await siteApi(locale)
    .chat.status({ locale })
    .catch(() => ({ chat: null }));
  return Response.json(status, { headers: { 'Cache-Control': CACHE.none } });
}

/**
 * `POST /chat/live`: a visitor's question. Browsers never reach the API: this passes it on with
 * the visitor's address, for the API's limits, and answers with words or a reason to show.
 */
export async function action({ request, url }: Route.ActionArgs) {
  const locale = localeOf(url);
  const question = readQuestion(await request.json().catch(() => null));
  if (!question) return Response.json({ problem: 'failed' } satisfies ChatReply, { status: 400 });
  try {
    const answer = await siteApi(locale, request, ANSWER_MS).chat.ask({ ...question, locale });
    return Response.json({ answer } satisfies ChatReply);
  } catch (e) {
    const problem = (isHttpError(e) && e.code ? PROBLEMS[e.code] : undefined) ?? 'failed';
    return Response.json({ problem } satisfies ChatReply);
  }
}
