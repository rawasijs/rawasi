import { useCan } from '@rawasi/react-hooks';
import { whatsappNumber } from '@rawasi/shared';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { PaymentLinkDetail } from '@starter/api-types';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { CopyField } from '@/components/CopyField';
import { Icon } from '@/components/Icon';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useSar } from './words';

/** The link on its way to its payer: copied, or sent by what is known of them. */
export function ShareCard({ link: l }: { link: PaymentLinkDetail }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const sar = useSar();
  const send = useMutation({
    mutationFn: (channel: 'email' | 'sms') => api.paymentLinks.send(l.id, { channels: [channel] }),
    onSuccess: () => toast(t('paymentLinks.share.sent')),
  });
  const words = t('paymentLinks.share.message', {
    name: l.payerName,
    amount: sar(l.amount),
    description: l.description,
    url: l.url,
  });
  // Without a number, WhatsApp asks whom to send it to.
  const whatsapp = `https://wa.me/${whatsappNumber(l.payerPhone) ?? ''}?text=${encodeURIComponent(words)}`;
  return (
    <Card aria-labelledby="payment-link-share">
      <CardHeader
        id="payment-link-share"
        title={t('paymentLinks.share.title')}
        aside={
          <a
            href={l.url}
            target="_blank"
            rel="noreferrer"
            className="text-sm font-semibold text-brand no-underline"
          >
            {t('paymentLinks.share.open')}
          </a>
        }
      />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <CopyField value={l.url} label={t('paymentLinks.share.link')} />
        <div className="flex flex-wrap gap-2.5">
          <a
            href={whatsapp}
            target="_blank"
            rel="noreferrer"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-[10px] bg-brand px-4 font-semibold text-on-brand no-underline hover:bg-brand-hover"
          >
            <Icon name="whatsapp" size={18} />
            {t('paymentLinks.share.whatsapp')}
          </a>
          {can('payment-links:create') && l.payerEmail && (
            <Button
              variant="secondary"
              icon="mail"
              busy={send.isPending && send.variables === 'email'}
              onClick={() => send.mutate('email')}
            >
              {t('paymentLinks.share.email')}
            </Button>
          )}
          {can('payment-links:create') && l.payerPhone && (
            <Button
              variant="secondary"
              icon="message"
              busy={send.isPending && send.variables === 'sms'}
              onClick={() => send.mutate('sms')}
            >
              {t('paymentLinks.share.sms')}
            </Button>
          )}
        </div>
        <FormError error={send.error} />
      </div>
    </Card>
  );
}
