import { useTranslation } from 'react-i18next';
import { money } from '@starter/shared';
import type { Strings } from '@starter/strings';

export const LINK_STATUSES = ['pending', 'paid', 'refunded', 'cancelled'] as const;

/** An amount with its currency, in words of the page. */
export function useSar() {
  const { t } = useTranslation();
  return (halalas: number) => `${money(halalas)} ${t('common.sar')}`;
}

/** A gateway's name as people know it. */
export function useGatewayName() {
  const { t } = useTranslation();
  return (name: string) =>
    t(`paymentLinks.settings.names.${name as keyof Strings['paymentLinks']['settings']['names']}`);
}
