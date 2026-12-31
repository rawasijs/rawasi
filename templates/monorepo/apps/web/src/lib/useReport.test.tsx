import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as Client from '@/api/client';
import { useReport } from './useReport';

const reportPage = vi.hoisted(() => vi.fn());
vi.mock('@/api/client', async (original) => ({
  ...(await original<typeof Client>()),
  api: { platform: { problems: { reportPage } } },
}));

describe('useReport', () => {
  beforeEach(() => {
    reportPage.mockReset().mockRejectedValue(new Error('signed out'));
  });

  it('tells of a page that broke once, and says nothing when that fails too', () => {
    const error = new TypeError('x is undefined');
    const { rerender } = renderHook(() => useReport(error, false));
    rerender();
    expect(reportPage).toHaveBeenCalledTimes(1);
    expect(reportPage).toHaveBeenCalledWith(
      expect.objectContaining({ path: '/', name: 'TypeError', message: 'x is undefined' }),
    );
  });

  it('is quiet about a page that did not arrive, or is not there', () => {
    renderHook(() => useReport(new Error('not loaded'), true));
    renderHook(() =>
      useReport({ status: 404, statusText: 'Not Found', internal: true, data: '' }, false),
    );
    expect(reportPage).not.toHaveBeenCalled();
  });
});
