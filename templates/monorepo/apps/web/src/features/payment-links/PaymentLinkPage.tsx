import { useTranslation } from 'react-i18next';
import type { CreatePaymentLink, PaymentLinkDetail } from '@starter/api-types';
import { useCan } from '@rawasi/react-hooks';
import {
  checkPaymentLink,
  civilDate,
  instantDate,
  mobile,
  type PaymentLinkValues,
} from '@starter/shared';
import { Link } from 'react-router';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Facts } from '@/components/Facts';
import { MoneyField, TextField } from '@/components/records/fields';
import {
  AsideCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { CancelLink } from './CancelLink';
import { RefundsCard } from './RefundsCard';
import { ShareCard } from './ShareCard';
import { LinkStatusChip } from './state';
import { useGatewayName, useSar } from './words';
import { WaitingCard } from './WaitingCard';

/** One link: sending it, how it was paid, and what was given back; or a new one. */
export function PaymentLinkPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.paymentLinks}
      read={api.paymentLinks.get}
      back={{ to: '/payment-links', label: t('paymentLinks.title') }}
    >
      {(link, back) => (link ? <LinkRecord link={link} back={back} /> : <NewLink back={back} />)}
    </OpenRecord>
  );
}

function LinkRecord({ link: l, back }: { link: PaymentLinkDetail; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const sar = useSar();
  const gateway = useGatewayName();
  return (
    <RecordPage
      resource="payment-links"
      queryKey={keys.paymentLinks}
      row={l}
      back={back}
      title={l.payerName}
      mark={<LinkStatusChip of={l} />}
      subtitle={l.description}
      actions={l.status === 'pending' && can('payment-links:update') && <CancelLink link={l} />}
      aside={
        <AsideCard title={t('paymentLinks.payment.title')}>
          <Facts
            facts={[
              [t('paymentLinks.amount'), sar(l.amount)],
              [t('paymentLinks.reference'), l.reference],
              [t('paymentLinks.form.payerPhone'), l.payerPhone && mobile(l.payerPhone)],
              [t('paymentLinks.form.payerEmail'), l.payerEmail],
              [t('paymentLinks.form.payBy'), l.payBy && civilDate(l.payBy)],
              [t('paymentLinks.asked'), instantDate(l.createdAt)],
              [t('paymentLinks.payment.by'), l.createdBy?.name],
              [t('paymentLinks.payment.at'), l.paidAt && instantDate(l.paidAt)],
              [
                t('paymentLinks.payment.via'),
                l.paidVia &&
                  (l.paidVia === 'manual'
                    ? t('paymentLinks.payment.manual')
                    : gateway(l.provider ?? '')),
              ],
              [t('paymentLinks.payment.note'), l.paidNote],
              [
                t('paymentLinks.payment.operation'),
                l.providerPaymentId && (
                  <bdi className="font-mono text-[13px] break-all">{l.providerPaymentId}</bdi>
                ),
              ],
            ]}
          />
          {l.record && (
            <Link to={l.record.page} className="font-semibold text-brand">
              {l.record.label}
            </Link>
          )}
        </AsideCard>
      }
    >
      {l.extra.map((x) => (
        <p
          key={x.providerPaymentId}
          role="alert"
          className="rounded-xl bg-danger-soft px-4 py-3 break-words text-danger"
        >
          {t('paymentLinks.extra', { provider: gateway(x.provider), id: x.providerPaymentId })}
        </p>
      ))}
      {l.status === 'pending' && !l.expired && <ShareCard link={l} />}
      {(l.status === 'pending' || l.status === 'cancelled') && <WaitingCard link={l} />}
      <RefundsCard link={l} />
    </RecordPage>
  );
}

function NewLink({ back }: { back: ListLink }) {
  const { t } = useTranslation();
  const form = useRecord<PaymentLinkValues, CreatePaymentLink, PaymentLinkDetail>({
    row: undefined,
    start: () => ({
      ...{ payerName: '', payerPhone: '', payerEmail: '' },
      ...{ description: '', amount: '', payBy: '' },
    }),
    check: (v) => checkPaymentLink(v),
    create: api.paymentLinks.create,
    queryKey: keys.paymentLinks,
    saved: () => t('paymentLinks.form.made'),
  });
  return (
    <RecordPage
      resource="payment-links"
      queryKey={keys.paymentLinks}
      row={undefined}
      form={form}
      back={back}
      title={t('paymentLinks.add')}
      submit={t('paymentLinks.form.submit')}
    >
      <FormSection>
        <TextField
          form={form}
          name="payerName"
          label={t('paymentLinks.form.payerName')}
          maxLength={200}
        />
        <MoneyField
          form={form}
          name="amount"
          label={t('paymentLinks.amount')}
          hint={t('paymentLinks.form.amountHint')}
        />
        <TextField
          form={form}
          name="description"
          wide
          label={t('paymentLinks.form.description')}
          hint={t('paymentLinks.form.descriptionHint')}
          maxLength={200}
        />
        <TextField
          form={form}
          name="payerPhone"
          optional
          ltr
          type="tel"
          label={t('paymentLinks.form.payerPhone')}
          placeholder="05XXXXXXXX"
        />
        <TextField
          form={form}
          name="payerEmail"
          optional
          ltr
          type="email"
          label={t('paymentLinks.form.payerEmail')}
          hint={t('paymentLinks.form.payerEmailHint')}
          maxLength={200}
        />
        <TextField
          form={form}
          name="payBy"
          optional
          type="date"
          label={t('paymentLinks.form.payBy')}
          hint={t('paymentLinks.form.payByHint')}
        />
      </FormSection>
    </RecordPage>
  );
}
