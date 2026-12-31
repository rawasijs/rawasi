import { useTranslation } from 'react-i18next';
import type { Webhook } from '@starter/api-types';
import { Chip } from '@/components/Chip';

/** Nothing while it is told of things: what is off says so, and who turned it off. */
export function StateChip({ webhook: w }: { webhook: Pick<Webhook, 'isActive' | 'pausedAt'> }) {
  const { t } = useTranslation();
  if (w.isActive) return null;
  return (
    <Chip tone={w.pausedAt ? 'danger' : 'stone'}>
      {t(w.pausedAt ? 'webhooks.paused' : 'webhooks.off')}
    </Chip>
  );
}
