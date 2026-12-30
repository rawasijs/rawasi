import { isHttpError } from '@rawasi/http';
// rawasi:feature marketing
import { browserSignals } from '@rawasi/marketing';
// rawasi:end marketing
import type { Route } from './+types/chat-request';
import { siteApi } from '../lib/api.server';
import { readRequest, type RequestReply } from '../lib/chat';

/** What the API refused: the name, the mobile, too many from here, or that it did not answer. */
function problemOf(error: unknown): RequestReply {
  if (!isHttpError(error)) return { problem: 'failed' };
  if (error.status === 429) return { problem: 'tooFast' };
  const wrong = error.errors.map((e) => e.field);
  if (wrong.includes('name')) return { problem: 'name' };
  return { problem: wrong.includes('phone') ? 'phone' : 'failed' };
}

/**
 * `POST /chat/request`: a name and a mobile left in the chat. It becomes a message like a form's,
 * with where the visitor came from.
 */
export async function action({ request, url }: Route.ActionArgs) {
  const locale = url.searchParams.get('locale') === 'en' ? 'en' : 'ar';
  const asked = readRequest(await request.json().catch(() => null));
  try {
    const { id } = await siteApi(locale, request).chat.request({
      ...asked,
      locale,
      // rawasi:feature marketing
      source: { ...asked.source, ...browserSignals(request.headers.get('Cookie')) },
      // rawasi:end marketing
    });
    return Response.json({ id } satisfies RequestReply);
  } catch (error) {
    return Response.json(problemOf(error));
  }
}
