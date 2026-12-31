import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { ApproverOption, MyApprovalDelegation } from '@starter/api-types';
import { civilDate, today } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { Button } from '@/components/Button';
import { Field, Input } from '@/components/Field';
import { Card, PageHeader } from '@/components/Layout';
import { ErrorState, FormError, Skeleton } from '@/components/States';
import { useToast } from '@/components/useToast';
import { ApproverPicker } from './ApproverPicker';

const KEY = [...keys.approvals, 'delegation'] as const;

/** Who decides in this person's place while they are away, and until when. */
export function DelegationPage() {
  const { t } = useTranslation();
  const q = useQuery({ queryKey: KEY, queryFn: () => api.approvals.delegation() });
  return (
    <>
      <PageHeader
        back={{ to: '/approvals', label: t('approvals.title') }}
        title={t('approvals.away.title')}
        subtitle={t('approvals.away.subtitle')}
      />
      {q.isPending ? (
        <Card>
          <Skeleton rows={3} />
        </Card>
      ) : q.isError ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </Card>
      ) : (
        <Delegation now={q.data} />
      )}
    </>
  );
}

function Delegation({ now: { delegation } }: { now: MyApprovalDelegation }) {
  const { t } = useTranslation();
  const toast = useToast();
  const client = useQueryClient();
  const [delegate, setDelegate] = useState<ApproverOption | null>(null);
  const [startsOn, setStartsOn] = useState(today());
  const [endsOn, setEndsOn] = useState('');
  const [tried, setTried] = useState(false);
  const save = useMutation({
    mutationFn: () => api.approvals.setDelegation({ delegateId: delegate!.id, startsOn, endsOn }),
    onSuccess: (now) => {
      client.setQueryData(KEY, now);
      toast(t('approvals.away.saved'));
      setDelegate(null);
      setTried(false);
    },
  });
  const end = useMutation({
    mutationFn: () => api.approvals.endDelegation(),
    onSuccess: () => {
      client.setQueryData(KEY, { delegation: null });
      toast(t('approvals.away.ended'));
    },
  });
  const wrongEnd = !endsOn
    ? t('common.required')
    : endsOn < startsOn || endsOn < today()
      ? t('approvals.away.endsBefore')
      : undefined;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setTried(true);
    if (delegate && startsOn && !wrongEnd) save.mutate();
  };
  if (delegation)
    return (
      <Card className="flex flex-wrap items-center justify-between gap-4 p-4 sm:p-5">
        <p>
          {t(delegation.isOn ? 'approvals.away.now' : 'approvals.away.later', {
            name: delegation.delegate.name,
            from: civilDate(delegation.startsOn, false),
            date: civilDate(delegation.endsOn),
          })}
        </p>
        <Button variant="secondary" disabled={end.isPending} onClick={() => end.mutate()}>
          {t('approvals.away.end')}
        </Button>
        <FormError error={end.error} />
      </Card>
    );
  return (
    <Card className="p-4 sm:p-5">
      <form noValidate onSubmit={submit} className="flex flex-col gap-4">
        <div className="grid items-start gap-4 sm:grid-cols-3">
          <ApproverPicker
            peopleOnly
            label={t('approvals.away.delegate')}
            placeholder={t('common.pick')}
            valueLabel={delegate?.name}
            error={tried && !delegate ? t('common.required') : undefined}
            onPick={setDelegate}
          />
          <Field label={t('approvals.away.from')}>
            {(p) => (
              <Input
                {...p}
                type="date"
                dir="ltr"
                className="text-end"
                value={startsOn}
                onChange={(e) => setStartsOn(e.target.value)}
              />
            )}
          </Field>
          <Field label={t('approvals.away.to')} error={tried ? wrongEnd : undefined}>
            {(p) => (
              <Input
                {...p}
                type="date"
                dir="ltr"
                className="text-end"
                min={startsOn}
                value={endsOn}
                onChange={(e) => setEndsOn(e.target.value)}
              />
            )}
          </Field>
        </div>
        <FormError error={save.error} />
        <Button type="submit" className="self-start" disabled={save.isPending}>
          {t('approvals.away.save')}
        </Button>
      </form>
    </Card>
  );
}
