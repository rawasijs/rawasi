// @vitest-environment node
import { HttpError } from '@rawasi/http';
import type { CreateCmsMessage } from '@starter/api-types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CACHE } from './cache';
import { stringsFor } from './i18n';
import { receiveMessage } from './message.server';

const SENT = '8369049f-b137-4db4-be7e-9d2171edb5e5';
const PAGE = 'b6c6cc24-20bd-4d0b-a7f9-3889b0d9cbe1';
const sendMessage = vi.fn<(message: CreateCmsMessage) => Promise<{ id: string }>>();
const post = (path: string, fields: Record<string, string>, headers = {}) => {
  const body = new URLSearchParams({ at: 'form-2-data', pageId: PAGE, ...fields });
  const url = new URL(`https://acme.sa${path}`);
  return receiveMessage(
    { request: new Request(url, { method: 'POST', body, headers }), url },
    { sendMessage },
  );
};
const typed = { name: 'سارة', mobile: '0551234567' };

beforeEach(() => void sendMessage.mockReset().mockResolvedValue({ id: SENT }));

describe('a message from a form of the site', () => {
  it('is answered in place to the page’s script', async () => {
    const answer = await post('/winter', { ...typed, inline: '1' });
    expect(sendMessage).toHaveBeenCalledWith({ ...typed, locale: 'ar', pageId: PAGE });
    expect(answer).toMatchObject({ data: { at: 'form-2-data', sent: SENT } });
  });

  it('brings a visitor without script back to the form, on the page as it was opened', async () => {
    const back = (await post('/en/winter?utm_source=x', typed)) as Response;
    expect(back.status).toBe(303);
    expect(back.headers.get('Location')).toBe(`/en/winter?utm_source=x&sent=${SENT}#form-2-data`);
    expect(back.headers.get('Cache-Control')).toBe(CACHE.none);
    expect(sendMessage).toHaveBeenCalledWith(expect.objectContaining({ locale: 'en' }));
  });

  // rawasi:feature marketing
  it('says where the visitor came from, and what they answered', async () => {
    const source = { utmSource: 'snapchat', scClickId: 'click-1', landingPath: '/winter', x: 1 };
    const cookie = 'consent=granted; _scid=browser-1; session=secret';
    await post('/contact', { ...typed, source: JSON.stringify(source) }, { cookie });
    expect(sendMessage).toHaveBeenCalledWith({
      ...{ ...typed, locale: 'ar', pageId: PAGE },
      source: {
        ...{ utmSource: 'snapchat', scClickId: 'click-1', landingPath: '/winter' },
        ...{ consent: 'granted', scCookie: 'browser-1' },
      },
    });
  });
  // rawasi:end marketing

  it('gives back what was typed with what to correct, and no copy of it is kept', async () => {
    sendMessage.mockRejectedValue(
      HttpError.fromBody(400, {
        ...{ statusCode: 400, error: 'Bad Request', message: 'x', path: '/', requestId: 'r' },
        timestamp: '2026-12-16T09:00:00.000Z',
        errors: [
          { code: 'VALIDATION_ERROR', field: 'mobile', message: 'x', meta: { rule: 'isPhone' } },
        ],
      }),
    );
    const words = stringsFor('ar').contact;
    const answer = await post('/winter', { name: 'سارة', mobile: '123' });
    expect(answer).toMatchObject({
      data: {
        at: 'form-2-data',
        values: { name: 'سارة', mobile: '123' },
        errors: { fields: { mobile: words.invalidMobile }, form: null },
      },
      init: { status: 400, headers: { 'Cache-Control': CACHE.none } },
    });
  });
});
