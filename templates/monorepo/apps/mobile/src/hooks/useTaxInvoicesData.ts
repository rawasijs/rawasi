import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TaxInvoice } from '@starter/api-types';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import { shareFile } from '@/services/share-file';
import {
  taxInvoicesChanged,
  PAGE_SIZE,
  useTaxInvoicesStore,
  type TaxInvoicesFilters,
} from '@/store';
import { errorMessage } from '@/utils/errors';
import { usePagedList } from './usePagedList';
import { useCan } from './useSession';

const fetchPage = (f: TaxInvoicesFilters, page: number) =>
  api.invoicing.list({ page, limit: PAGE_SIZE, ...(f.status ? { status: f.status } : {}) });

/** The tax invoices and credit notes, 20 at a time: all, the drafts or the issued. */
export function useTaxInvoicesData() {
  const list = usePagedList(useTaxInvoicesStore, fetchPage);
  return {
    ...list,
    showStatus: (status: TaxInvoicesFilters['status']) => list.setFilters({ status }),
    open: (id: string) => router.push({ pathname: '/invoicing/[id]', params: { id } }),
  };
}

/** One invoice: what it says, issuing it while it is a draft, then its PDF and its email. */
export function useTaxInvoiceData(id: string) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [invoice, setInvoice] = useState<TaxInvoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const toast = useToast();
  const [busy, setBusy] = useState<'issue' | 'pdf' | 'send' | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setInvoice(await api.invoicing.get(id));
    } catch (e) {
      setError(errorMessage(e));
    }
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  /** Runs one action at a time; a refusal shows above the buttons. */
  const run = async (what: NonNullable<typeof busy>, work: () => Promise<void>) => {
    setBusy(what);
    setFailure(null);
    try {
      await work();
      return true;
    } catch (e) {
      setFailure(errorMessage(e));
      return false;
    } finally {
      setBusy(null);
    }
  };

  const issueNow = () =>
    run('issue', async () => {
      setInvoice(await api.invoicing.issue(id));
      taxInvoicesChanged();
    });

  return {
    invoice,
    error,
    failure,
    busy,
    retry: load,
    mayIssue: invoice?.status === 'draft' && can('invoicing-invoices:issue'),
    /** An issued document's PDF goes to the share sheet; one who may issue may also email it. */
    mayShare: invoice?.status === 'issued',
    maySend: invoice?.status === 'issued' && can('invoicing-invoices:issue'),
    pdf: () =>
      run('pdf', async () => {
        const blob = await api.invoicing.pdf(id);
        await shareFile(blob, `${invoice?.number ?? id}.pdf`, 'application/pdf');
      }),
    /** Emails it (the buyer's address when `email` is empty); true once the API took it. */
    send: (email: string) =>
      run('send', async () => {
        const sent = await api.invoicing.send(id, email.trim() || undefined);
        toast(t('invoicing.view.sent', { email: sent.email }));
      }),
    issue: () =>
      Alert.alert(t('mobile.invoicing.issueConfirm'), undefined, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('invoicing.view.issue'), onPress: () => void issueNow() },
      ]),
  };
}
