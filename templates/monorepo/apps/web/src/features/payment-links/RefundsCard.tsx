import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { useTranslation } from 'react-i18next';
import type { PaymentLinkDetail, PaymentRefund, RefundPaymentLink } from '@starter/api-types';
import { instantDate, parseSar, sarInput } from '@starter/shared';
import { api } from '@/api/client';
import { Button } from '@/components/Button';
import { Dialog } from '@/components/Dialog';
import { Field, Input } from '@/components/Field';
import { Card, CardHeader } from '@/components/Layout';
import { FormError } from '@/components/States';
import { useToast } from '@/components/useToast';
import { RefundStatusChip } from './state';
import { useGatewayName, useSar } from './words';
import { useLinkAction } from './useLink';

/** What was given back of a paid link, and giving back more of it. */
export function RefundsCard({ link: l }: { link: PaymentLinkDetail }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [asking, setAsking] = useState(false);
  const may = can('payment-links:refund') && l.refundable > 0;
  if (!may && l.refunds.length === 0) return null;
  return (
    <Card aria-labelledby="payment-link-refunds">
      <CardHeader
        id="payment-link-refunds"
        title={t('paymentLinks.refund.title')}
        aside={
          may && (
            <Button variant="secondary" icon="undo" onClick={() => setAsking(true)}>
              {t('paymentLinks.refund.do')}
            </Button>
          )
        }
      />
      {l.refunds.length > 0 && (
        <ul>
          {l.refunds.map((r) => (
            <Refund key={r.id} link={l} refund={r} />
          ))}
        </ul>
      )}
      {asking && <RefundDialog link={l} onClose={() => setAsking(false)} />}
    </Card>
  );
}

function Refund({ link: l, refund: r }: { link: PaymentLinkDetail; refund: PaymentRefund }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const sar = useSar();
  const again = useLinkAction(() => api.paymentLinks.sendRefund(l.id, r.id));
  const settle = useLinkAction((outcome: 'done' | 'failed') =>
    api.paymentLinks.settleRefund(l.id, r.id, outcome),
  );
  // One being sent this moment is not asked about: only one that stayed so.
  const unsure = r.status === 'unknown' || r.status === 'sending';
  return (
    <li className="flex flex-col gap-2 border-t border-line-soft px-4 py-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="num font-semibold">{sar(r.amount)}</span>
        <RefundStatusChip status={r.status} />
        <span className="text-[13px] text-faint">
          {[instantDate(r.createdAt), r.requestedBy?.name].filter(Boolean).join(' · ')}
        </span>
      </div>
      <p dir="auto" className="text-sm break-words text-muted">
        {r.reason}
      </p>
      {r.problem && (
        <p dir="auto" className="text-[13px] break-words text-danger">
          {r.problem}
        </p>
      )}
      {can('payment-links:refund') && r.status === 'unsent' && (
        <div>
          <Button variant="secondary" busy={again.isPending} onClick={() => again.mutate()}>
            {t('paymentLinks.refund.again')}
          </Button>
        </div>
      )}
      {can('payment-links:refund') && unsure && (
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="text-sm text-muted">{t('paymentLinks.refund.unsure')}</span>
          <Button
            variant="secondary"
            disabled={settle.isPending}
            onClick={() => settle.mutate('done')}
          >
            {t('paymentLinks.refund.wasMade')}
          </Button>
          <Button
            variant="secondary"
            disabled={settle.isPending}
            onClick={() => settle.mutate('failed')}
          >
            {t('paymentLinks.refund.wasNot')}
          </Button>
        </div>
      )}
      <FormError error={again.error ?? settle.error} />
    </li>
  );
}

function RefundDialog({ link: l, onClose }: { link: PaymentLinkDetail; onClose: () => void }) {
  const { t } = useTranslation();
  const toast = useToast();
  const sar = useSar();
  const gateway = useGatewayName();
  const [amount, setAmount] = useState(sarInput(l.refundable));
  const [reason, setReason] = useState('');
  const [pressed, setPressed] = useState(false);
  const halalas = parseSar(amount);
  const wrong = {
    amount: !halalas
      ? t('common.invalidAmount')
      : halalas > l.refundable
        ? t('paymentLinks.refund.tooMuch', { amount: sar(l.refundable) })
        : undefined,
    reason: reason.trim() ? undefined : t('common.required'),
  };
  const refund = useLinkAction(
    (body: RefundPaymentLink) => api.paymentLinks.refund(l.id, body),
    () => {
      toast(t('paymentLinks.refund.done'));
      onClose();
    },
  );
  return (
    <Dialog open title={t('paymentLinks.refund.dialog', { name: l.payerName })} onClose={onClose}>
      <form
        noValidate
        className="flex flex-col gap-3.5"
        onSubmit={(e) => {
          e.preventDefault();
          setPressed(true);
          if (halalas && !wrong.amount && !wrong.reason)
            refund.mutate({ amount: halalas, reason: reason.trim() });
        }}
      >
        <p className="text-muted">
          {l.paidVia === 'manual'
            ? t('paymentLinks.refund.manualNote')
            : t('paymentLinks.refund.gatewayNote', { provider: gateway(l.provider ?? '') })}
        </p>
        <Field
          label={t('paymentLinks.refund.amount')}
          hint={t('paymentLinks.refund.left', { amount: sar(l.refundable) })}
          error={pressed ? wrong.amount : undefined}
        >
          {(p) => (
            <Input
              {...p}
              dir="ltr"
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
            />
          )}
        </Field>
        <Field label={t('paymentLinks.refund.reason')} error={pressed ? wrong.reason : undefined}>
          {(p) => (
            <Input
              {...p}
              value={reason}
              maxLength={500}
              onChange={(e) => setReason(e.target.value)}
            />
          )}
        </Field>
        <FormError error={refund.error} />
        <div className="flex flex-wrap justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button type="submit" variant="danger" busy={refund.isPending}>
            {t('paymentLinks.refund.submit')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
