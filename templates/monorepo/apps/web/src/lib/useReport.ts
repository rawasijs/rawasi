import { useEffect } from 'react';
import { isRouteErrorResponse } from 'react-router';
import { api } from '@/api/client';

/**
 * Tells the API that this page broke, so the staff hear of it without being told. Not of a page
 * whose file did not arrive (the connection, or a release), nor of an address that is not there.
 * Said once, and quietly: whoever is not signed in is not heard.
 */
export function useReport(error: unknown, expected: boolean) {
  useEffect(() => {
    if (expected || isRouteErrorResponse(error)) return;
    const e = error instanceof Error ? error : new Error(String(error));
    void api.platform.problems
      .reportPage({
        path: location.pathname.slice(0, 500),
        name: e.name.slice(0, 100) || 'Error',
        message: e.message.slice(0, 2000),
        ...(e.stack ? { stack: e.stack.slice(0, 20_000) } : {}),
      })
      .catch(() => undefined);
  }, [error, expected]);
}
