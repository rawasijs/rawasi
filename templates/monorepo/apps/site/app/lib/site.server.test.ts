// @vitest-environment node
import { HttpError } from '@rawasi/http';
import type { Site } from '@starter/api-types';
import { RouterContextProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { options, optionsWith } from '../test/site';

const details = vi.fn<(q: { locale: string }) => Promise<Partial<Site>>>();
const redirect = vi.fn<(path: string) => Promise<{ to: string }>>();
vi.mock('./api.server', () => ({ siteApi: () => ({ details, redirect }) }));

const { openPage, rememberSite, siteOf } = await import('./site.server');
const at = (path = '/blog') => ({
  request: new Request(`https://acme.sa${path}`),
  context: new RouterContextProvider(),
});

beforeEach(() => {
  details.mockReset().mockResolvedValue({ locale: 'ar', name: 'أكمي', options });
  redirect
    .mockReset()
    .mockRejectedValue(new HttpError({ status: 404, code: 'NOT_FOUND', message: '' }));
});

describe('the site’s details in a request', () => {
  it('are asked for once, in the address’s language, whoever needs them', async () => {
    const request = at('/en/blog');
    rememberSite(request);
    expect(details).not.toHaveBeenCalled();
    const both = await Promise.all([siteOf(request), siteOf(request), openPage('blog', request)]);
    expect(details).toHaveBeenCalledOnce();
    expect(details).toHaveBeenCalledWith({ locale: 'en' });
    expect(both.every((s) => s.name === 'أكمي')).toBe(true);
  });

  it('are asked for again in another request', async () => {
    await siteOf(at());
    await siteOf(at());
    expect(details).toHaveBeenCalledTimes(2);
  });
});

describe('a page the staff closed', () => {
  beforeEach(() => {
    details.mockResolvedValue({ locale: 'ar', options: optionsWith('blog', { enabled: false }) });
  });

  it('answers as an address with nothing on it', async () => {
    const thrown = await openPage('blog', at()).catch((e: unknown) => e as Response);
    expect((thrown as Response).status).toBe(404);
    await expect(openPage('contact', at('/contact'))).resolves.toMatchObject({ locale: 'ar' });
  });

  it('leads where the admin’s redirect for it says', async () => {
    redirect.mockResolvedValue({ to: '/news' });
    const thrown = await openPage('blog', at()).catch((e: unknown) => e as Response);
    expect((thrown as Response).status).toBe(301);
    expect((thrown as Response).headers.get('Location')).toBe('/news');
  });
});
