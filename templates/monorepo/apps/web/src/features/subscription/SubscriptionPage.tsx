import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { MySubscription, Plan, PlanChoice, SubscriptionInvoice } from '@starter/api-types';
import { civilDate, LOCALE, money, nextDate, planName, subscriptionTone } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { ConfirmDialog } from '@/components/Dialog';
import { Icon } from '@/components/Icon';
import { Card, CardHeader, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { useBackToSettings } from '@/layout/settings';
import { InvoicesCard } from './InvoicesCard';
import { PlanPicker } from './PlanPicker';

/**
 * My subscription: its plan and state, the invoice waiting (paid on the gateway's page, which
 * sends the payer back here with `?invoice=`), the plans to subscribe to or move to, my invoices.
 */
export function SubscriptionPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const { can } = useCan();
  const mayChange = can('subscriptions:update');
  const back = useBackToSettings();
  const [params, setParams] = useSearchParams();
  const [cancelling, setCancelling] = useState(false);

  const mine = useQuery({ queryKey: keys.subscription, queryFn: () => api.subscriptions.mine() });
  const plans = useQuery({ queryKey: keys.plans, queryFn: () => api.subscriptions.plans() });
  const done = (message: string) => {
    void client.invalidateQueries({ queryKey: keys.subscription });
    toast(message);
  };

  const pay = useMutation({
    mutationFn: (invoice: Pick<SubscriptionInvoice, 'id'>) =>
      api.subscriptions.checkout(invoice.id, { locale: LOCALE }),
    onSuccess: (checkout) => {
      if (checkout.redirectUrl) window.location.assign(checkout.redirectUrl);
      else toast(t('subscription.noPaymentPage'));
    },
  });
  const choose = useMutation({
    mutationFn: ({ choice, isNew }: { choice: PlanChoice; isNew: boolean }) =>
      isNew ? api.subscriptions.subscribe(choice) : api.subscriptions.change(choice),
    onSuccess: (result, { isNew }) => {
      if (isNew) done(t('subscription.subscribed'));
      else
        done(
          result.subscription.pendingChange
            ? t('subscription.changeLater')
            : t('subscription.changed'),
        );
      // The first invoice (or an upgrade's, with no card to charge): straight to its payment.
      if (result.invoice?.status === 'open') pay.mutate(result.invoice);
    },
  });
  const cancel = useMutation({
    mutationFn: () => api.subscriptions.cancel(),
    onSuccess: () => {
      setCancelling(false);
      done(t('subscription.canceled'));
    },
  });
  const resume = useMutation({
    mutationFn: () => api.subscriptions.resume(),
    onSuccess: () => done(t('subscription.resumed')),
  });
  const forgetCard = useMutation({
    mutationFn: () => api.subscriptions.forgetCard(),
    onSuccess: () => done(t('subscription.cardForgotten')),
  });

  // Back from the gateway's page: the API asks it what became of the payment, once.
  const returned = params.get('invoice');
  const asked = useRef<string | null>(null);
  const confirm = useMutation({
    mutationFn: (invoiceId: string) => api.subscriptions.confirm(invoiceId),
    onSuccess: (invoice) =>
      done(invoice.status === 'paid' ? t('subscription.paid') : t('subscription.notPaidYet')),
    onSettled: () =>
      setParams(
        (p) => {
          p.delete('invoice');
          return p;
        },
        { replace: true },
      ),
  });
  const { mutate: confirmPayment } = confirm;
  useEffect(() => {
    if (!returned || asked.current === returned) return;
    asked.current = returned;
    confirmPayment(returned);
  }, [returned, confirmPayment]);

  const failure =
    confirm.error ?? pay.error ?? choose.error ?? resume.error ?? forgetCard.error ?? null;

  return (
    <>
      <PageHeader
        back={back}
        title={t('subscription.title')}
        subtitle={t('subscription.subtitle')}
      />
      <FormError error={failure} />
      {mine.isPending || plans.isPending ? (
        <Skeleton rows={4} />
      ) : mine.isError || plans.isError ? (
        <ErrorState
          error={mine.error ?? plans.error}
          onRetry={() => void Promise.all([mine.refetch(), plans.refetch()])}
        />
      ) : (
        <div className="flex flex-col gap-4">
          <Current
            mine={mine.data}
            plans={plans.data}
            mayChange={mayChange}
            paying={pay.isPending}
            onPay={(invoice) => pay.mutate(invoice)}
            onCancel={() => setCancelling(true)}
            onResume={() => resume.mutate()}
            resuming={resume.isPending}
            onForgetCard={() => forgetCard.mutate()}
            forgetting={forgetCard.isPending}
          />
          <PlanPicker
            plans={plans.data}
            mine={mine.data}
            mayChange={mayChange}
            busy={choose.isPending || pay.isPending}
            onChoose={(choice, isNew) => choose.mutate({ choice, isNew })}
          />
          {mine.data.subscription && (
            <InvoicesCard
              mayPay={mayChange}
              paying={pay.isPending}
              onPay={(invoice) => pay.mutate(invoice)}
            />
          )}
        </div>
      )}
      <ConfirmDialog
        open={cancelling}
        title={t('subscription.cancelConfirm.title')}
        text={t('subscription.cancelConfirm.text')}
        confirm={t('subscription.cancelConfirm.confirm')}
        busy={cancel.isPending}
        error={cancel.error}
        onConfirm={() => cancel.mutate()}
        onClose={() => setCancelling(false)}
      />
    </>
  );
}

/** The subscription now: its plan, state and next date, the kept card, the invoice to pay. */
function Current({
  mine,
  plans,
  mayChange,
  paying,
  onPay,
  onCancel,
  onResume,
  resuming,
  onForgetCard,
  forgetting,
}: {
  mine: MySubscription;
  plans: Plan[];
  mayChange: boolean;
  paying: boolean;
  onPay: (invoice: { id: string }) => void;
  onCancel: () => void;
  onResume: () => void;
  resuming: boolean;
  onForgetCard: () => void;
  forgetting: boolean;
}) {
  const { t } = useTranslation();
  const s = mine.subscription;
  if (!s) {
    return (
      <Card className="px-4 py-5">
        <p className="text-muted">{t('subscription.none')}</p>
      </Card>
    );
  }
  const next = nextDate(s);
  const pending = s.pendingChange && plans.find((p) => p.key === s.pendingChange?.plan);
  const live = s.status !== 'canceled';
  return (
    <Card aria-labelledby="current-title">
      <CardHeader
        id="current-title"
        title={mine.plan ? planName(mine.plan) : s.plan}
        aside={
          <Chip tone={subscriptionTone(s.status)}>{t(`subscription.status.${s.status}`)}</Chip>
        }
      />
      <div className="flex flex-col gap-3 px-4 pb-4">
        <p className="text-sm text-muted">
          {t(`subscription.interval.${s.interval}`)}
          {next && ` · ${t(`subscription.next.${next.kind}`, { date: civilDate(next.date) })}`}
        </p>
        {pending && (
          <p className="text-sm text-muted">
            {t('subscription.pendingChange', { plan: planName(pending) })}
          </p>
        )}
        {mine.openInvoice && mayChange && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[10px] bg-amber-soft px-3 py-2.5">
            <span className="font-semibold text-amber">
              {t('subscription.openInvoice', { amount: money(mine.openInvoice.total) })}
            </span>
            <Button busy={paying} onClick={() => onPay(mine.openInvoice!)}>
              {t('subscription.pay')}
            </Button>
          </div>
        )}
        {live && (
          <p className="flex items-center gap-2 text-sm text-muted">
            <Icon name="card" />
            {s.card
              ? t('subscription.card', { brand: s.card.brand ?? '', last4: s.card.last4 ?? '' })
              : t('subscription.noCard')}
          </p>
        )}
        {mayChange && live && (
          <div className="flex flex-wrap gap-2.5">
            {s.cancelAtPeriodEnd ? (
              <Button variant="secondary" busy={resuming} onClick={onResume}>
                {t('subscription.resume')}
              </Button>
            ) : (
              <Button variant="secondary" onClick={onCancel}>
                {t('subscription.cancel')}
              </Button>
            )}
            {s.card && (
              <Button variant="ghost" busy={forgetting} onClick={onForgetCard}>
                {t('subscription.forgetCard')}
              </Button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
