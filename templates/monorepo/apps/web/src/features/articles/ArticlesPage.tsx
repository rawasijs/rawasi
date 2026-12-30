import { useState } from 'react';
import { useCan } from '@rawasi/react-hooks';
import { formatDateTime } from '@rawasi/shared';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import type { ArticlePlan } from '@starter/api-types';
import { LOCALE } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button, ButtonLink } from '@/components/Button';
import { Card, PageHeader } from '@/components/Layout';
import { ErrorState, Skeleton } from '@/components/States';
import { TabsLine } from '@/features/cms/components/Choice';
import { ArticleList } from './ArticleList';
import { PlanForm } from './PlanForm';
import { Sources } from './Sources';
import { WriteNow } from './WriteNow';

const TABS = ['list', 'sources', 'plan'] as const;

/** The articles that write themselves: what was written, where ideas come from, and the plan. */
export function ArticlesPage() {
  const { t } = useTranslation();
  const { can } = useCan();
  const [params, setParams] = useSearchParams();
  const [writing, setWriting] = useState(false);
  const tab = TABS.find((x) => x === params.get('tab')) ?? 'list';
  const plan = useQuery({ queryKey: [...keys.articles, 'plan'], queryFn: api.articles.plan });
  return (
    <>
      <PageHeader
        title={t('articles.title')}
        subtitle={t('articles.subtitle')}
        actions={
          can('cms-articles:write') && (
            <Button
              icon="spark"
              // What stops it is said under this.
              disabled={!plan.data || plan.data.blocked !== null}
              onClick={() => setWriting(true)}
            >
              {t('articles.write.open')}
            </Button>
          )
        }
      />
      {plan.data && <Status plan={plan.data} />}
      <TabsLine
        label={t('articles.part')}
        value={tab}
        options={TABS.map((value) => ({ value, label: t(`articles.tabs.${value}`) }))}
        onChange={(value) => setParams(value === 'list' ? {} : { tab: value }, { replace: true })}
      />
      {tab === 'list' ? (
        <ArticleList />
      ) : plan.isPending ? (
        <Skeleton rows={6} />
      ) : plan.isError ? (
        <ErrorState error={plan.error} onRetry={() => void plan.refetch()} />
      ) : tab === 'sources' ? (
        <Sources plan={plan.data} />
      ) : (
        <PlanForm plan={plan.data} />
      )}
      {writing && <WriteNow onClose={() => setWriting(false)} />}
    </>
  );
}

/** In one line what happens next, or what stops it and the way to put it right. */
function Status({ plan }: { plan: ArticlePlan }) {
  const { t } = useTranslation();
  const { can } = useCan();
  return (
    <Card as="div" className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:px-5">
      <p role="status" className="min-w-0 flex-1 basis-60">
        {plan.blocked ? (
          <span className="font-medium text-amber">{t(`articles.status.${plan.blocked}`)}</span>
        ) : (
          <>
            <span className="font-medium">
              {plan.nextAt
                ? t('articles.status.next', { when: formatDateTime(plan.nextAt, LOCALE) })
                : t('articles.status.never')}
            </span>{' '}
            <span className="text-muted">{t(`articles.status.${plan.mode}`)}</span>
          </>
        )}
      </p>
      {plan.blocked && can(plan.blocked === 'off' ? 'ai-settings:view' : 'ai-usage:view') && (
        <ButtonLink variant="secondary" to={plan.blocked === 'off' ? '/ai/model' : '/ai/usage'}>
          {t(plan.blocked === 'off' ? 'articles.status.choose' : 'articles.status.raise')}
        </ButtonLink>
      )}
    </Card>
  );
}
