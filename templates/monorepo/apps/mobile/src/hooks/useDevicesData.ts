import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { DeviceSession } from '@starter/api-types';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import { PAGE_SIZE, useSessionsStore, type DevicesFilters } from '@/store';
import { confirmThen } from '@/utils/confirm';
import { errorMessage } from '@/utils/errors';
import { usePagedList } from './usePagedList';

const fetchPage = (_filters: DevicesFilters, page: number) =>
  api.auth.sessions.list({ page, limit: PAGE_SIZE });

/** My signed-in devices, last used first; any but this one is signed out at once, after a yes. */
export function useDevicesData() {
  const { t } = useTranslation();
  const toast = useToast();
  const list = usePagedList(useSessionsStore, fetchPage);
  /** The device being signed out (`others` for all but this one). */
  const [ending, setEnding] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const name = (s: DeviceSession) => s.device ?? t('account.sessions.unknown');

  const endWith = (id: string, call: () => Promise<void>, done: string) => async () => {
    setEnding(id);
    setFailure(null);
    try {
      await call();
      toast(done);
      await list.refresh();
    } catch (e) {
      setFailure(errorMessage(e));
    }
    setEnding(null);
  };
  const question = (title: string, action: string) => ({
    title,
    action,
    cancel: t('common.cancel'),
  });

  return {
    ...list,
    name,
    ending,
    failure,
    end: (s: DeviceSession) =>
      confirmThen(
        question(t('mobile.account.endConfirm', { device: name(s) }), t('account.sessions.end')),
        () => void endWith(s.id, () => api.auth.sessions.end(s.id), t('account.sessions.ended'))(),
      ),
    endOthers: () =>
      confirmThen(
        question(t('mobile.account.endOthersConfirm'), t('account.sessions.endOthers')),
        () =>
          void endWith(
            'others',
            () => api.auth.sessions.endOthers(),
            t('account.sessions.endedOthers'),
          )(),
      ),
  };
}
