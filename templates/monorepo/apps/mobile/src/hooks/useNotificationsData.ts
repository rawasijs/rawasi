import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import type { InAppNotification, NotificationPreference } from '@starter/api-types';
import { api } from '@/services/api';
import { appRouteOf } from '@/services/push';
import {
  notificationsChanged,
  PAGE_SIZE,
  useNotificationsStore,
  type NotificationsFilters,
} from '@/store';
import { errorMessage } from '@/utils/errors';
import { usePagedList } from './usePagedList';

const fetchPage = (f: NotificationsFilters, page: number) =>
  api.notifications.list({ page, limit: PAGE_SIZE, ...(f.unread ? { unread: true } : {}) });

/** My notifications, newest first: opening one marks it read and goes where it points. */
export function useNotificationsData() {
  const list = usePagedList(useNotificationsStore, fetchPage);
  return {
    ...list,
    showUnread: (unread: boolean) => list.setFilters({ unread }),
    open: async (n: InAppNotification) => {
      if (!n.readAt) {
        await api.notifications.read([n.id]).catch(() => undefined);
        notificationsChanged();
      }
      router.push(appRouteOf(n.link));
    },
    readAll: async () => {
      await api.notifications.read();
      void list.refresh();
    },
  };
}

/** How many of mine are unread: the «more» tab's link says it. */
export function useUnreadNotifications() {
  const [count, setCount] = useState(0);
  useFocusEffect(
    useCallback(() => {
      let live = true;
      api.notifications
        .unread()
        .then((r) => live && setCount(r.count))
        .catch(() => undefined);
      return () => {
        live = false;
      };
    }, []),
  );
  return count;
}

/** The notifications I may turn off, by channel. */
export function useNotificationPreferences() {
  const [preferences, setPreferences] = useState<NotificationPreference[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api.notifications
      .preferences()
      .then(setPreferences)
      .catch((e: unknown) => setError(errorMessage(e)));
  }, []);
  return {
    preferences,
    error,
    set: async (templateKey: string, channel: string, enabled: boolean) => {
      setError(null);
      try {
        setPreferences(
          await api.notifications.setPreference({
            templateKey,
            channel: channel as NotificationPreference['channels'][number]['channel'],
            enabled,
          }),
        );
      } catch (e) {
        setError(errorMessage(e));
      }
    },
  };
}
