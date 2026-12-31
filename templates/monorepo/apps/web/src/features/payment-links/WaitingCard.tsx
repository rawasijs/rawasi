import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { PaymentLinkDetail } from '@starter/api-types';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { fieldError } from '@/lib/errors';
import { useLinkAction } from './useLink';

/** Not paid yet: the gateway asked again, or money that came another way written down. */
export function WaitingCard({ link: l }: { link: PaymentLinkDetail }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const [marking, setMarking] = useState(false);
  const [note, setNote] = useState('');
  const check = useLinkAction(
    () => api.paymentLinks.check(l.id),
    (now) => {
      if (now.status !== 'paid') toast(t('paymentLinks.checked'));
    },
  );
  const mark = useLinkAction(
    () => api.paymentLinks.markPaid(l.id, note.trim()),
    () => setMarking(false),
  );
  return (
    <Card className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
      <p className="min-w-0 flex-[1_1_240px] text-muted">{t('paymentLinks.waiting')}</p>
      <div className="flex flex-wrap gap-2.5">
        <Button variant="secondary" busy={check.isPending} onClick={() => check.mutate()}>
          {t('paymentLinks.check')}
        </Button>
        {l.status === 'pending' && can('payment-links:update') && (
          <Button variant="secondary" onClick={() => setMarking(true)}>
            {t('paymentLinks.markPaid')}
          </Button>
        )}
      </div>
      <FormError error={check.error} />
      <Dialog
        open={marking}
        title={t('paymentLinks.markPaidTitle')}
        onClose={() => setMarking(false)}
      >
        <form
          noValidate
          className="flex flex-col gap-3.5"
          onSubmit={(e) => {
            e.preventDefault();
            mark.mutate();
          }}
        >
          <p className="text-muted">{t('paymentLinks.markPaidText')}</p>
          <Field label={t('paymentLinks.markPaidNote')} error={fieldError(mark.error, 'note')}>
            {(p) => (
              <Input
                {...p}
                value={note}
                maxLength={500}
                placeholder={t('paymentLinks.markPaidPlaceholder')}
                onChange={(e) => setNote(e.target.value)}
              />
            )}
          </Field>
          <FormError error={mark.error} />
          <div className="flex flex-wrap justify-end gap-2.5">
            <Button variant="secondary" onClick={() => setMarking(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" busy={mark.isPending} disabled={!note.trim()}>
              {t('paymentLinks.markPaidSubmit')}
            </Button>
          </div>
        </form>
      </Dialog>
    </Card>
  );
}
