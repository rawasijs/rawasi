import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useTranslation } from 'react-i18next';
import type { MySubscription, Plan, PlanChoice } from '@starter/api-types';
import { LOCALE, nextDate, priceFor } from '@starter/shared';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import { confirmThen } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { useCan } from './useSession';

type Interval = PlanChoice['interval'];

/**
 * My subscription on the phone: the plan and its state, the invoice to pay (on the gateway's page,
 * in the phone's browser; back from it, the API asks the gateway what became of it), and the plans
 * to subscribe to or move to.
 */
export function useSubscriptionData() {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = useCan();
  const [mine, setMine] = useState<MySubscription | null>(null);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [error, setError] = useState<string | null>(null);
  const [interval, chooseInterval] = useState<Interval>('month');
  /** What is being done: `pay`, `cancel`, `resume`, `card`, or the key of the plan chosen. */
  const [busy, setBusy] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  /** The invoice paid in the browser on Android: asked about once the app is back in front. */
  const [returning, setReturning] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [m, p] = await Promise.all([api.subscriptions.mine(), api.subscriptions.plans()]);
      setMine(m);
      setPlans(p);
      setError(null);
      setStatus('ready');
      if (m.subscription && m.subscription.status !== 'canceled')
        chooseInterval(m.subscription.interval);
    } catch (e) {
      setError(errorMessage(e));
      setStatus('error');
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** Runs a change with its busy state and failure line, says it is done, shows what is now. */
  const run = async (what: string, work: () => Promise<string>) => {
    setBusy(what);
    setFailure(null);
    try {
      toast(await work());
      await load();
    } catch (e) {
      setFailure(errorMessage(e));
    }
    setBusy(null);
  };

  /** Back from the gateway's page: the API asks it what became of the payment. */
  const settle = useCallback(
    async (invoiceId: string) => {
      setBusy('pay');
      setFailure(null);
      try {
        const invoice = await api.subscriptions.confirm(invoiceId);
        toast(invoice.status === 'paid' ? t('subscription.paid') : t('subscription.notPaidYet'));
        await load();
      } catch (e) {
        setFailure(errorMessage(e));
      }
      setBusy(null);
    },
    [load, t, toast],
  );

  useEffect(() => {
    if (!returning) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      setReturning(null);
      void settle(returning);
    });
    return () => sub.remove();
  }, [returning, settle]);

  /** The gateway's page for an open invoice, in the phone's browser. */
  const pay = async (invoiceId: string) => {
    setBusy('pay');
    setFailure(null);
    try {
      const checkout = await api.subscriptions.checkout(invoiceId, { locale: LOCALE });
      if (!checkout.redirectUrl) {
        setFailure(t('subscription.noPaymentPage'));
        setBusy(null);
        return;
      }
      const result = await WebBrowser.openBrowserAsync(checkout.redirectUrl);
      setBusy(null);
      // iOS closed the page: the payer is back. Android opened the browser beside the app.
      if (result.type === WebBrowser.WebBrowserResultType.OPENED) setReturning(invoiceId);
      else await settle(invoiceId);
    } catch (e) {
      setFailure(errorMessage(e));
      setBusy(null);
    }
  };

  /** Subscribes to a plan and pays its first invoice, or moves to it. */
  const choose = async (plan: Plan) => {
    const current = mine?.subscription?.status === 'canceled' ? null : mine?.subscription;
    setBusy(plan.key);
    setFailure(null);
    try {
      const choice = { plan: plan.key, interval, quantity: current?.quantity ?? 1 };
      const result = current
        ? await api.subscriptions.change(choice)
        : await api.subscriptions.subscribe(choice);
      toast(
        !current
          ? t('subscription.subscribed')
          : result.subscription.pendingChange
            ? t('subscription.changeLater')
            : t('subscription.changed'),
      );
      await load();
      setBusy(null);
      if (result.invoice?.status === 'open') await pay(result.invoice.id);
    } catch (e) {
      setFailure(errorMessage(e));
      setBusy(null);
    }
  };

  const current = mine?.subscription?.status === 'canceled' ? null : (mine?.subscription ?? null);

  return {
    status,
    error,
    retry: load,
    mine,
    current,
    next: current ? nextDate(current) : null,
    plans,
    interval,
    chooseInterval,
    priceOf: (plan: Plan) => priceFor(plan, interval),
    busy,
    failure,
    mayChange: can('subscriptions:update'),
    pay: (invoiceId: string) => void pay(invoiceId),
    choose: (plan: Plan) => void choose(plan),
    cancel: () =>
      confirmThen(
        {
          title: t('subscription.cancelConfirm.title'),
          action: t('subscription.cancelConfirm.confirm'),
          cancel: t('common.cancel'),
        },
        () =>
          void run('cancel', async () => {
            await api.subscriptions.cancel();
            return t('subscription.canceled');
          }),
      ),
    resume: () =>
      void run('resume', async () => {
        await api.subscriptions.resume();
        return t('subscription.resumed');
      }),
    forgetCard: () =>
      void run('card', async () => {
        await api.subscriptions.forgetCard();
        return t('subscription.cardForgotten');
      }),
  };
}
