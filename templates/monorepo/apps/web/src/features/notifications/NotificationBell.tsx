import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Icon } from '@/components/Icon';

/** How often the badge asks again, while the app is open. */
const EVERY_MS = 60_000;

/** The bell: a link to my notifications, with how many are unread. */
export function NotificationBell({ className = '' }: { className?: string }) {
  const { t } = useTranslation();
  const q = useQuery({
    queryKey: [...keys.notifications, 'unread'],
    queryFn: api.notifications.unread,
    refetchInterval: EVERY_MS,
  });
  const count = q.data?.count ?? 0;
  return (
    <Link
      to="/notifications"
      aria-label={count ? t('notifications.bellUnread', { count }) : t('notifications.bell')}
      title={t('notifications.bell')}
      className={`relative flex size-11 shrink-0 items-center justify-center rounded-[10px] text-muted no-underline hover:bg-sunken ${className}`}
    >
      <Icon name="bell" />
      {count > 0 && (
        <span
          aria-hidden="true"
          className="num absolute end-1.5 top-1.5 min-w-[18px] rounded-full bg-danger px-1 text-center text-[11px] leading-[18px] font-semibold text-on-danger"
        >
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
