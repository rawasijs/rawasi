import type { SiteApi } from '@starter/api-client';
import { splitLocale } from '@starter/shared';
import { data, redirect } from 'react-router';
import { CACHE } from './cache';
import { contactErrors, contactMessage, readContactForm, type MessageAnswer } from './contact';
import { stringsFor } from './i18n';

const NO_STORE = { 'Cache-Control': CACHE.none };

/**
 * A message sent from one of the site's forms, to the page it stands on (`url`): every route that
 * may hold one has this as its `action`. The page's script shows the answer in place; without it
 * the visitor comes back to the page with the message's number (`?sent=`: Post/Redirect/Get, so a
 * reload sends nothing twice), or to the form with what to correct.
 */
export async function receiveMessage(
  { request, url }: { request: Request; url: URL },
  client: Pick<SiteApi, 'sendMessage'>,
) {
  const { locale } = splitLocale(url.pathname);
  const form = readContactForm(await request.formData());
  const { at, inline, values } = form;
  try {
    const { id } = await client.sendMessage(contactMessage(form, locale));
    if (inline) return data<MessageAnswer>({ at, sent: id }, { headers: NO_STORE });
    const back = new URL(url);
    back.searchParams.set('sent', id);
    return redirect(`${back.pathname}${back.search}#${at}`, { status: 303, headers: NO_STORE });
  } catch (error) {
    const errors = contactErrors(error, form, stringsFor(locale).contact);
    return data<MessageAnswer>(
      { at, values, errors },
      { status: errors.status, headers: NO_STORE },
    );
  }
}
