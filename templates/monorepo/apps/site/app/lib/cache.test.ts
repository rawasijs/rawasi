// @vitest-environment node
import { expect, it } from 'vitest';
import { CACHE, pageHeaders } from './cache';

it('a page may be kept for everyone, what its form was answered for nobody', () => {
  expect(pageHeaders()).toEqual({ 'Cache-Control': CACHE.page });
  expect(pageHeaders({ actionHeaders: new Headers() })).toEqual({ 'Cache-Control': CACHE.page });
  const actionHeaders = new Headers({ 'Cache-Control': CACHE.none });
  expect(pageHeaders({ actionHeaders })).toEqual({ 'Cache-Control': CACHE.none });
});
