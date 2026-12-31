import { useEffect, useRef } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { whatsappNumber } from '@rawasi/shared';
import type { CmsMessage } from '@starter/api-types';
import { useToast } from '@/components/common';
import { api } from '@/services/api';
import {
  PAGE_SIZE,
  siteMessagesChanged,
  useSiteMessagesStore,
  type SiteMessagesFilters,
} from '@/store';
import { confirmThen } from '@/utils/confirm';
import { useOpenRecord } from './useOpenRecord';
import { usePagedList } from './usePagedList';
import { useCan } from './useSession';

const fetchPage = ({ status }: SiteMessagesFilters, page: number) =>
  api.cms.messages.list({ page, limit: PAGE_SIZE, ...(status ? { status } : {}) });
const read = (id: string) => api.cms.messages.get(id);

/** What visitors sent from the site, the newest first. */
export function useSiteMessagesData() {
  const list = usePagedList(useSiteMessagesStore, fetchPage);
  return {
    ...list,
    showStatus: (status: SiteMessagesFilters['status']) => list.setFilters({ status }),
    open: (id: string) => router.push({ pathname: '/site-messages/[id]', params: { id } }),
  };
}

/** One message: opening it reads it, then the ways to answer, by what its sender left. */
export function useSiteMessageData(id: string) {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = useCan();
  const { record, run, ...rest } = useOpenRecord<CmsMessage, 'mark' | 'remove'>(id, read);
  const mayUpdate = can('cms-messages:update');

  const mark = (isRead: boolean) =>
    run('mark', async () => {
      const saved = await api.cms.messages.update(id, { read: isRead });
      siteMessagesChanged();
      return saved;
    });
  // Once, when it is opened: it may be marked new again while it is read.
  const opened = useRef(false);
  const unread = record !== null && !record.readAt;
  useEffect(() => {
    if (!record || opened.current) return;
    opened.current = true;
    if (unread && mayUpdate) void mark(true);
  });

  const removeNow = async () => {
    if (!(await run('remove', () => api.cms.messages.remove(id)))) return;
    siteMessagesChanged();
    toast(t('cms.messages.remove.done'));
    router.back();
  };
  const go = (url: string) => () => void Linking.openURL(url).catch(() => undefined);
  const whatsapp = whatsappNumber(record?.mobile);
  return {
    ...rest,
    message: record,
    unread,
    mayUpdate,
    mayRemove: can('cms-messages:delete'),
    toggleRead: () => void mark(unread),
    /** Each is null where the sender left nothing it needs. */
    answer: {
      whatsapp: whatsapp ? go(`https://wa.me/${whatsapp}`) : null,
      call: record?.mobile ? go(`tel:${record.mobile}`) : null,
      email: record?.email
        ? go(
            `mailto:${record.email}${record.subject ? `?subject=${encodeURIComponent(record.subject)}` : ''}`,
          )
        : null,
    },
    remove: () =>
      confirmThen(
        {
          title: t('cms.messages.remove.title', { name: record?.name ?? '' }),
          action: t('common.delete'),
          cancel: t('common.cancel'),
        },
        () => void removeNow(),
      ),
  };
}
