import { isHttpError } from '@rawasi/http';
import { QueryClient } from '@tanstack/react-query';

/** Lists stay fresh for half a minute; a 4xx is never retried (it would answer the same). */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: true,
      retry: (count, error) =>
        !(isHttpError(error) && error.status >= 400 && error.status < 500) && count < 2,
    },
  },
});
