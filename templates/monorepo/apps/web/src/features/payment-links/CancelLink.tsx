import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { PaymentLinkDetail } from '@starter/api-types';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { ConfirmDialog } from '@/components/Dialog';
import { useToast } from '@/components/useToast';
import { useLinkAction } from './useLink';

/** Asks for it no more. */
export function CancelLink({ link: l }: { link: PaymentLinkDetail }) {
  const { t } = useTranslation();
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const cancel = useLinkAction(
    () => api.paymentLinks.cancel(l.id),
    () => {
      setAsking(false);
      toast(t('paymentLinks.cancelled'));
    },
  );
  return (
    <>
      <Button variant="secondary" icon="close" onClick={() => setAsking(true)}>
        {t('paymentLinks.cancel')}
      </Button>
      <ConfirmDialog
        open={asking}
        title={t('paymentLinks.cancelTitle', { name: l.payerName })}
        text={t('paymentLinks.cancelText')}
        confirm={t('paymentLinks.cancelConfirm')}
        busy={cancel.isPending}
        error={cancel.error}
        onConfirm={() => cancel.mutate()}
        onClose={() => setAsking(false)}
      />
    </>
  );
}
