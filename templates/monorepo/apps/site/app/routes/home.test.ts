// @vitest-environment node
import { RouterContextProvider } from 'react-router';
import { expect, it, vi } from 'vitest';

const home = vi.fn(() => Promise.resolve({ page: null, featured: [], latest: [] }));
vi.mock('../lib/api.server', () => ({ siteApi: () => ({ home }) }));

const { loader } = await import('./home');

it('is in its address’s language, also when the browser asks for its data alone', async () => {
  // Followed from another page, `/en` is asked for as `/en.data`: only `url` says which page it is.
  const { locale } = await loader({
    request: new Request('https://acme.sa/en.data?_routes=root'),
    url: new URL('https://acme.sa/en'),
    context: new RouterContextProvider(),
    params: {},
  } as never);
  expect(locale).toBe('en');
  expect(home).toHaveBeenCalledWith({ locale: 'en' });
});
