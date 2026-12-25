import type { SeoCheck } from '@rawasi/cms';
import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';
import { Icon } from '@/components/Icon';

const MARKS = {
  good: { icon: 'check', tone: 'text-brand' },
  warn: { icon: 'alert', tone: 'text-amber' },
  bad: { icon: 'alert', tone: 'text-danger' },
} as const;

type Check = Pick<SeoCheck, 'level' | 'count'> & { code: string };

/** What a check found, in words: what is right, or what to do about it. */
export function SeoChecks({
  checks,
  columns = false,
}: {
  checks: readonly Check[];
  /** Two beside each other where there is room for them. */
  columns?: boolean;
}) {
  const { t, i18n } = useTranslation();
  return (
    <div className="@container">
      <ul className={`grid gap-x-6 gap-y-2 ${columns ? '@2xl:grid-cols-2' : ''}`}>
        {checks.map((c) => {
          const key = `cms.seo.checks.${c.code}`;
          return (
            <li key={c.code} className="flex items-start gap-2 text-[13.5px]">
              <Icon
                name={MARKS[c.level].icon}
                size={18}
                className={`mt-0.5 ${MARKS[c.level].tone}`}
              />
              <span>{i18n.exists(key) ? t(key as ParseKeys, { n: c.count ?? 0 }) : c.code}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
