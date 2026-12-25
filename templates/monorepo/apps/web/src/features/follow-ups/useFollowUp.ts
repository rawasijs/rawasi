import { useCan } from '@rawasi/react-hooks';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FollowedRecord, UpdateFollowUp } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { kindOf } from './kinds';

/** One record's, and what is kept of it under that: its story. */
export const followUpKey = ({ entityType, entityId }: FollowedRecord) =>
  [...keys.followUps, 'record', entityType, entityId] as const;

/** Who goes back to a record, and when. */
export const useFollowUp = (record: FollowedRecord, enabled = true) =>
  useQuery({
    queryKey: followUpKey(record),
    queryFn: () => api.followUps.get(record),
    enabled,
  });

/** How many wait today, are late, coming or with no day yet: everyone's (`all`), or one person's. */
export function useFollowUpCounts(assignee: string) {
  const { can } = useCan();
  return useQuery({
    queryKey: [...keys.followUps, 'counts', assignee],
    queryFn: () => api.followUps.counts({ assignee }),
    enabled: can('follow-ups:view'),
    placeholderData: keepPreviousData,
  });
}

/** Changes it: only what is given. Everything that shows it is read again. */
export function useChangeFollowUp() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ record, ...change }: UpdateFollowUp & { record: FollowedRecord }) =>
      api.followUps.update(record, change),
    onSuccess: (saved, { record }) => {
      // Shown at once, as the API saved it.
      client.setQueryData(followUpKey(record), saved);
      void client.invalidateQueries({ queryKey: keys.followUps });
      void client.invalidateQueries({ queryKey: kindOf(record.entityType).list });
    },
  });
}
