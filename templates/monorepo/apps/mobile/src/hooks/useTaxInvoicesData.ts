import { useCallback, useState } from 'react';
import { Alert } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { TaxInvoice } from '@starter/api-types';
import { api } from '@/services/api';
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

/** One invoice: what it says, and issuing it while it is a draft. */
export function useTaxInvoiceData(id: string) {
  const { t } = useTranslation();
  const { can } = useCan();
  const [invoice, setInvoice] = useState<TaxInvoice | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  const issueNow = async () => {
    setBusy(true);
    setFailure(null);
    try {
      setInvoice(await api.invoicing.issue(id));
      taxInvoicesChanged();
    } catch (e) {
      setFailure(errorMessage(e));
    } finally {
      setBusy(false);
    }
  };

  return {
    invoice,
    error,
    failure,
    busy,
    retry: load,
    mayIssue: invoice?.status === 'draft' && can('invoicing-invoices:issue'),
    issue: () =>
      Alert.alert(t('mobile.invoicing.issueConfirm'), undefined, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('invoicing.view.issue'), onPress: () => void issueNow() },
      ]),
  };
}
