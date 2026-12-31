import { useState } from 'react';
import { Linking, Share } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { whatsappNumber } from '@rawasi/shared';
import type { PaymentLinkDetail } from '@starter/api-types';
import { checkPaymentLink, money, type PaymentLinkValues } from '@starter/shared';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import {
  PAGE_SIZE,
  paymentLinksChanged,
  usePaymentLinksStore,
  type PaymentLinksFilters,
} from '@/store';
import { confirmThen } from '@/utils/confirm';
import { errorMessage, fieldError } from '@/utils/errors';
import { useOpenRecord } from './useOpenRecord';
import { usePagedList } from './usePagedList';
import { useCan } from './useSession';

const fetchPage = ({ search, status }: PaymentLinksFilters, page: number) =>
  api.paymentLinks.list({
    ...{ page, limit: PAGE_SIZE },
    ...(search ? { search } : {}),
    ...(status ? { status } : {}),
  });
const read = (id: string) => api.paymentLinks.get(id);

/** What customers were asked for, 20 at a time. */
export function usePaymentLinksData() {
  const { can } = useCan();
  const list = usePagedList(usePaymentLinksStore, fetchPage);
  return {
    ...list,
    search: (search: string) => list.setFilters({ ...list.filters, search }),
    showStatus: (status: PaymentLinksFilters['status']) =>
      list.setFilters({ ...list.filters, status }),
    open: (id: string) => router.push({ pathname: '/payment-links/[id]', params: { id } }),
    mayAsk: can('payment-links:create'),
    ask: () => router.push('/payment-links/new'),
  };
}

type Doing = 'email' | 'sms' | 'check' | 'paid' | 'cancel';

/** One link: sending it to its payer, whether it was paid, and money that came another way. */
export function usePaymentLinkData(id: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = useCan();
  const { record: link, run, ...rest } = useOpenRecord<PaymentLinkDetail, Doing>(id, read);
  const waits = link?.status === 'pending';
  const open = waits && !link.expired;

  const words = () =>
    t('paymentLinks.share.message', {
      name: link!.payerName,
      amount: `${money(link!.amount)} ${t('common.sar')}`,
      description: link!.description,
      url: link!.url,
    });
  const cancelNow = async () => {
    if (!(await run('cancel', () => api.paymentLinks.cancel(id)))) return;
    paymentLinksChanged();
    toast(t('paymentLinks.cancelled'));
  };

  return {
    ...rest,
    link,
    mayShare: open,
    mayEmail: open && !!link.payerEmail && can('payment-links:create'),
    mayText: open && !!link.payerPhone && can('payment-links:create'),
    mayCheck: waits || link?.status === 'cancelled',
    mayUpdate: waits && can('payment-links:update'),
    /** Without a number, WhatsApp asks whom to send it to. */
    whatsapp: () =>
      Linking.openURL(
        `https://wa.me/${whatsappNumber(link!.payerPhone) ?? ''}?text=${encodeURIComponent(words())}`,
      ).catch(() => undefined),
    /** The phone's own sheet: any other app, or copying it. */
    share: () => Share.share({ message: words() }).catch(() => undefined),
    send: async (channel: 'email' | 'sms') => {
      if (await run(channel, () => api.paymentLinks.send(id, { channels: [channel] })))
        toast(t('paymentLinks.share.sent'));
    },
    /** Asks the gateway now. */
    check: () =>
      run('check', async () => {
        const now = await api.paymentLinks.check(id);
        if (now.status === 'paid') paymentLinksChanged();
        else toast(t('paymentLinks.checked'));
        return now;
      }),
    /** Money that came by transfer or in cash; true once it is written down. */
    markPaid: async (note: string) => {
      const done = await run('paid', () => api.paymentLinks.markPaid(id, note.trim()));
      if (done) paymentLinksChanged();
      return done;
    },
    cancel: () =>
      confirmThen(
        {
          title: t('paymentLinks.cancelTitle', { name: link?.payerName ?? '' }),
          action: t('paymentLinks.cancelConfirm'),
          cancel: t('common.cancel'),
        },
        () => void cancelNow(),
      ),
  };
}

const EMPTY: PaymentLinkValues = {
  ...{ payerName: '', payerPhone: '', payerEmail: '' },
  ...{ description: '', amount: '', payBy: '' },
};

/** A new link: whom it is asked of, how much, and what for. */
export function useNewPaymentLinkData() {
  const { t } = useTranslation();
  const toast = useToast();
  const [values, setValues] = useState(EMPTY);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<unknown>(null);
  const { body, errors } = checkPaymentLink(values);

  const save = async () => {
    setChecked(true);
    if (!body) return;
    setBusy(true);
    setRefusal(null);
    try {
      const made = await api.paymentLinks.create(body);
      paymentLinksChanged();
      toast(t('paymentLinks.form.made'));
      router.replace({ pathname: '/payment-links/[id]', params: { id: made.id } });
    } catch (e) {
      setRefusal(e);
      setBusy(false);
    }
  };
  return {
    values,
    set: (field: keyof PaymentLinkValues, value: string) =>
      setValues((v) => ({ ...v, [field]: value })),
    errorOf: (field: keyof PaymentLinkValues) => {
      const key = errors[field];
      return (checked && key ? t(key) : undefined) ?? fieldError(refusal, field);
    },
    busy,
    failure: refusal ? errorMessage(refusal) : null,
    save,
  };
}
