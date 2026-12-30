// rawasi:feature marketing
import { browserSignals, readSource } from '@rawasi/marketing';
// rawasi:end marketing
import type { SiteApi } from '@starter/api-client';
import type { SendCmsForm } from '@starter/api-types';
import { splitLocale } from '@starter/shared';
import { data, redirect, type RouterContextProvider } from 'react-router';
import { CACHE } from './cache';
import {
  contactErrors,
  contactMessage,
  formErrors,
  messageId,
  readContactForm,
  type MessageAnswer,
} from './contact';
import { FORM_ID, readAnswers } from './forms';
import { stringsFor } from './i18n';
import { siteOf } from './site.server';

const NO_STORE = { 'Cache-Control': CACHE.none };

/**
 * A message sent from one of the site's forms, to the page it stands on (`url`): every route that
 * may hold one has this as its `action`. The page's script shows the answer in place; without it
 * the visitor comes back to the page with the message's number (`?sent=`: Post/Redirect/Get, so a
 * reload sends nothing twice), or to the form with what to correct.
 */
export async function receiveMessage(
  {
    request,
    url,
    context,
  }: { request: Request; url: URL; context?: Readonly<RouterContextProvider> },
  client: Pick<SiteApi, 'sendMessage' | 'sendForm'>,
) {
  const { locale } = splitLocale(url.pathname);
  const posted = await request.formData();
  const form = readContactForm(posted);
  const { at, inline, pageId, website } = form;
  // One the staff built says which it is, and its answers are its own.
  const staffForm = posted.get(FORM_ID);
  const built = typeof staffForm === 'string' ? messageId(staffForm) : null;
  const values = built ? readAnswers(posted) : form.values;
  const message = contactMessage(form, locale);
  const answered: SendCmsForm = {
    answers: values,
    locale,
    ...(pageId ? { pageId } : {}),
    ...(website ? { website } : {}),
  };
  // rawasi:feature marketing
  const source = posted.get('source');
  if (typeof source === 'string') {
    const from = { ...readSource(source), ...browserSignals(request.headers.get('Cookie')) };
    message.source = from;
    answered.source = from;
  }
  // rawasi:end marketing
  try {
    const { id } = built
      ? await client.sendForm(built, answered)
      : await client.sendMessage(message);
    if (inline) return data<MessageAnswer>({ at, sent: id }, { headers: NO_STORE });
    const back = new URL(url);
    back.searchParams.set('sent', id);
    return redirect(`${back.pathname}${back.search}#${at}`, { status: 303, headers: NO_STORE });
  } catch (error) {
    const site = context ? await siteOf({ url, context }).catch(() => null) : null;
    const words = stringsFor(locale, site).contact;
    const errors = built ? formErrors(error, words) : contactErrors(error, form, words);
    return data<MessageAnswer>(
      { at, values, errors },
      { status: errors.status, headers: NO_STORE },
    );
  }
}
