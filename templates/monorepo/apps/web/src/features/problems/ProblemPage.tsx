import { useCan } from '@rawasi/react-hooks';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ProblemDetail } from '@starter/api-types';
import { ago, instantDate } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Chip } from '@/components/Chip';
import { CopyButton } from '@/components/CopyButton';
import { Facts } from '@/components/Facts';
import { Card, CardHeader } from '@/components/Layout';
import { AsideCard, OpenRecord, RecordPage, type ListLink } from '@/components/records/RecordPage';
import { useToast } from '@/components/useToast';
import { codeOf } from './words';

/** One of the problems: where it was met and how often, what a developer needs, and «resolved». */
export function ProblemPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.problems}
      read={api.platform.problems.get}
      back={{ to: '/platform/problems', label: t('problems.title') }}
    >
      {(problem, back) => problem && <ProblemRecord problem={problem} back={back} />}
    </OpenRecord>
  );
}

function ProblemRecord({ problem: p, back }: { problem: ProblemDetail; back: ListLink }) {
  const { t } = useTranslation();
  const { can } = useCan();
  const toast = useToast();
  const client = useQueryClient();
  const code = codeOf(p);
  const resolve = useMutation({
    mutationFn: () => api.platform.problems.resolve(p.id),
    onSuccess: (now) => {
      client.setQueryData([...keys.problems, p.id], now);
      toast(t('problems.resolved'));
      return client.invalidateQueries({ queryKey: keys.problems });
    },
  });
  /** What a developer is sent: all of it, in one press. */
  const details = [`${p.name}: ${p.message}`, p.place, p.requestId, p.stack]
    .filter(Boolean)
    .join('\n');

  return (
    <RecordPage
      resource="problems"
      queryKey={keys.problems}
      row={p}
      back={back}
      title={code ? t(`problems.codes.${code}`) : <bdi>{p.message}</bdi>}
      mark={
        p.resolvedAt ? (
          <Chip tone="brand">{t('problems.states.resolved')}</Chip>
        ) : (
          <Chip tone="danger">{t('problems.count', { count: p.count })}</Chip>
        )
      }
      subtitle={ago(p.lastAt)}
      actions={
        !p.resolvedAt &&
        can('problems:update') && (
          <Button disabled={resolve.isPending} onClick={() => resolve.mutate()}>
            {t('problems.resolve')}
          </Button>
        )
      }
      aside={
        <AsideCard title={t('problems.about')}>
          <Facts
            facts={[
              [t('problems.source'), t(`problems.sources.${p.source}`)],
              [t('problems.place'), !code && <bdi dir="ltr">{p.place}</bdi>],
              [t('problems.times'), t('problems.count', { count: p.count })],
              [t('problems.first'), instantDate(p.firstAt)],
              [t('problems.last'), instantDate(p.lastAt)],
              [t('problems.requestId'), p.requestId && <bdi dir="ltr">{p.requestId}</bdi>],
              [t('problems.resolvedAt'), p.resolvedAt && instantDate(p.resolvedAt)],
              [t('problems.resolvedBy'), p.resolvedBy?.name],
            ]}
          />
          {p.requestId && <p className="text-[12.5px] text-faint">{t('problems.requestIdHint')}</p>}
        </AsideCard>
      }
    >
      {code ? (
        <Card className="p-4 sm:p-5">
          <p>{t(`problems.todo.${code}`)}</p>
        </Card>
      ) : (
        <Card aria-label={t('problems.calls')}>
          <CardHeader
            title={t('problems.calls')}
            aside={<CopyButton text={details}>{t('problems.copy')}</CopyButton>}
          />
          <pre
            dir="ltr"
            className="overflow-x-auto border-t border-line px-4 py-3.5 text-start text-[12.5px] leading-relaxed"
          >
            {`${p.name}: ${p.message}\n${p.stack ?? ''}`.trim()}
          </pre>
        </Card>
      )}
    </RecordPage>
  );
}
