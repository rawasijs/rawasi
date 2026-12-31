import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApprovalRequestDetail } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { useToast } from '@/components/useToast';

/** Whoever asked takes it back, while it waits. */
export function CancelRequest({ request: r }: { request: ApprovalRequestDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [asking, setAsking] = useState(false);
  const cancel = useMutation({
    mutationFn: () => api.approvals.cancel(r.id),
    onSuccess: (now) => {
      client.setQueryData([...keys.approvals, r.id], now);
      toast(t('approvals.cancelled'));
      setAsking(false);
      return client.invalidateQueries({ queryKey: keys.approvals });
    },
  });
  return (
    <>
      <Button variant="secondary" icon="undo" onClick={() => setAsking(true)}>
        {t('approvals.cancel')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t('approvals.cancelTitle', { name: r.title })}
        text={t('approvals.cancelText')}
        confirm={t('approvals.cancelConfirm')}
        busy={cancel.isPending}
        error={cancel.error}
        onConfirm={() => cancel.mutate()}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
