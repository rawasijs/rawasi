import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { PaymentLinkDetail } from '@starter/api-types';
import { keys } from '@/api/keys';

/** Something done to a link: the page shows what the API answered, and the lists are read again. */
export function useLinkAction<V = void>(
  run: (values: V) => Promise<PaymentLinkDetail>,
  done?: (link: PaymentLinkDetail) => void,
) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (link) => {
      client.setQueryData([...keys.paymentLinks, link.id], link);
      done?.(link);
      return client.invalidateQueries({ queryKey: keys.paymentLinks });
    },
  });
}
