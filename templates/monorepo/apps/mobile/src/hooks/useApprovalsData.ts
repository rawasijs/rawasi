import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import type { ApprovalRequestDetail, ApprovalType, DecideApproval } from '@starter/api-types';
import { checkApprovalRequest, type ApprovalRequestValues } from '@starter/shared';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import { approvalsChanged, PAGE_SIZE, useApprovalsStore, type ApprovalsFilters } from '@/store';
import { confirmThen } from '@/utils/confirm';
import { errorMessage, fieldError } from '@/utils/errors';
import { useOpenRecord } from './useOpenRecord';
import { usePagedList } from './usePagedList';
import { useCan } from './useSession';

const fetchPage = ({ scope }: ApprovalsFilters, page: number) =>
  api.approvals.list({ scope, page, limit: PAGE_SIZE });
const read = (id: string) => api.approvals.get(id);
const open = (id: string) => router.push({ pathname: '/approvals/[id]', params: { id } });

/** The requests that wait for me to agree, or those I asked for. */
export function useApprovalsData() {
  const { can } = useCan();
  const list = usePagedList(useApprovalsStore, fetchPage);
  return {
    ...list,
    show: (scope: ApprovalsFilters['scope']) => list.setFilters({ scope }),
    open,
    mayAsk: can('approvals:create'),
    ask: () => router.push('/approvals/new'),
  };
}

/** One request: its path and what each said, my own decision, or withdrawing it. */
export function useApprovalData(id: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const { record, run, ...rest } = useOpenRecord<
    ApprovalRequestDetail,
    DecideApproval['decision'] | 'cancel'
  >(id, read);
  const [comment, setComment] = useState('');
  const [why, setWhy] = useState(false);

  /** A refusal says why. */
  const decide = async (decision: DecideApproval['decision']) => {
    const text = comment.trim();
    setWhy(decision === 'reject' && !text);
    if (decision === 'reject' && !text) return;
    const done = await run(decision, () =>
      api.approvals.decide(id, { decision, ...(text ? { comment: text } : {}) }),
    );
    if (!done) return;
    approvalsChanged();
    toast(t('approvals.decide.done'));
  };
  const withdraw = async () => {
    if (!(await run('cancel', () => api.approvals.cancel(id)))) return;
    approvalsChanged();
    toast(t('approvals.cancelled'));
  };

  return {
    ...rest,
    request: record,
    comment,
    setComment,
    commentError: why && !comment.trim() ? t('approvals.decide.why') : undefined,
    decide,
    cancel: () =>
      confirmThen(
        {
          title: t('approvals.cancelTitle', { name: record?.title ?? '' }),
          action: t('approvals.cancelConfirm'),
          cancel: t('common.cancel'),
        },
        () => void withdraw(),
      ),
  };
}

const EMPTY: ApprovalRequestValues = { typeId: '', title: '', details: '', amount: '' };

/** Asking for something: its kind (with an amount where it needs one), then who it goes to. */
export function useNewApprovalData() {
  const { t } = useTranslation();
  const toast = useToast();
  const [types, setTypes] = useState<ApprovalType[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [values, setValues] = useState(EMPTY);
  const [checked, setChecked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<unknown>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      setTypes((await api.approvals.types.list({ active: true, limit: 100 })).data);
    } catch (e) {
      setError(errorMessage(e));
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const type = types?.find((x) => x.id === values.typeId);
  const { body, errors } = checkApprovalRequest(values, type?.asksAmount ?? false);
  const send = async () => {
    setChecked(true);
    if (!body) return;
    setBusy(true);
    setRefusal(null);
    try {
      const made = await api.approvals.create(body);
      approvalsChanged();
      toast(t('approvals.form.sent'));
      router.replace({ pathname: '/approvals/[id]', params: { id: made.id } });
    } catch (e) {
      setRefusal(e);
      setBusy(false);
    }
  };
  return {
    types,
    type,
    error,
    retry: load,
    values,
    set: (field: keyof ApprovalRequestValues, value: string) =>
      setValues((v) => ({ ...v, [field]: value })),
    errorOf: (field: keyof ApprovalRequestValues) => {
      const key = errors[field];
      return (checked && key ? t(key) : undefined) ?? fieldError(refusal, field);
    },
    busy,
    failure: refusal ? errorMessage(refusal) : null,
    send,
  };
}
