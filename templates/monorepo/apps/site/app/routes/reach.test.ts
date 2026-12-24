// @vitest-environment node
import { HttpError } from '@rawasi/http';
import { RouterContextProvider } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Site } from '@starter/api-types';

const details = vi.fn<() => Promise<Partial<Site>>>();
const redirect = vi.fn<(path: string) => Promise<{ to: string }>>();
vi.mock('../lib/api.server', () => ({ siteApi: () => ({ details, redirect }) }));

const { loader } = await import('./reach');
const open = async (path: string): Promise<Response> => {
  const args = {
    request: new Request(`https://acme.sa${path}`),
    context: new RouterContextProvider(),
    params: {},
  };
  return loader(args as never).catch((thrown: unknown) => {
    if (thrown instanceof Response) return thrown;
    throw thrown;
  });
};

beforeEach(() => {
  details.mockReset().mockResolvedValue({
    ...{ whatsapp: '+966551234567', phone: '+966112345678', email: 'hello@acme.sa' },
  });
  redirect
    .mockReset()
    .mockRejectedValue(new HttpError({ status: 404, code: 'NOT_FOUND', message: '' }));
});

describe('the site’s contacts as addresses', () => {
  it.each([
    ['/whatsapp', 'https://wa.me/966551234567'],
    ['/en/whatsapp/', 'https://wa.me/966551234567'],
    ['/call', 'tel:+966112345678'],
    ['/en/email', 'mailto:hello@acme.sa'],
  ])('sends %s to what the settings hold', async (path, to) => {
    const res = await open(path);
    // Not 301: the number may change, and browsers keep a 301 for good.
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe(to);
  });

  it('keeps the message a link starts', async () => {
    const text = encodeURIComponent('أريد عرض الشتاء');
    expect((await open(`/whatsapp?text=${text}`)).headers.get('Location')).toBe(
      `https://wa.me/966551234567?text=${text}`,
    );
  });

  it('has nothing on it while the settings hold no number', async () => {
    details.mockResolvedValue({ whatsapp: null, phone: null, email: null });
    expect((await open('/whatsapp')).status).toBe(404);
    expect(redirect).toHaveBeenCalledWith('/whatsapp');
  });
});
