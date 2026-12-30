import { useTranslation } from 'react-i18next';
import { ago } from '@starter/shared';
import type { IntegrationTest } from '@starter/api-types';
import { Icon, type IconName } from '@/components/Icon';

const SIGNS: Record<IntegrationTest['result'], { icon: IconName; tone: string }> = {
  ok: { icon: 'check', tone: 'text-brand' },
  warn: { icon: 'alert', tone: 'text-amber' },
  fail: { icon: 'close', tone: 'text-danger' },
};

/** How a try went, and what to do when it did not go out. */
export function TestResult({ test }: { test: IntegrationTest }) {
  const { t } = useTranslation();
  const { icon, tone } = SIGNS[test.result];
  return (
    <p className="flex items-start gap-2 text-[13.5px]">
      <Icon name={icon} size={17} className={`mt-0.5 shrink-0 ${tone}`} />
      <span className="min-w-0 break-words">
        {t(`integrations.checks.${test.code}`, {
          to: test.meta.to ?? '',
          said: test.meta.said ?? '',
        })}{' '}
        <span className="text-faint">{t('integrations.tested', { ago: ago(test.testedAt) })}</span>
      </span>
    </p>
  );
}
