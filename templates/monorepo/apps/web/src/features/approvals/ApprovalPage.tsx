import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { ApprovalRequestDetail, CreateApprovalRequest } from '@starter/api-types';
import { instantDate, parseSar } from '@starter/shared';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
// rawasi:feature attachments
import { Attachments } from '@/components/Attachments';
// rawasi:end attachments
import { Facts } from '@/components/Facts';
import { Card } from '@/components/Layout';
import { ChoiceField, MoneyField, TextField } from '@/components/records/fields';
import {
  AsideCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord, type Checked } from '@/components/records/useRecord';
import { EmptyState, ErrorState, Skeleton } from '@/components/States';
import { CancelRequest } from './CancelRequest';
import { DecideCard } from './DecideCard';
import { PathCard } from './PathCard';
import { Amount, ApprovalStatusChip } from './state';

/** One request: what is asked, its path and what each person said; or a new one. */
export function ApprovalPage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.approvals}
      read={api.approvals.get}
      back={{ to: '/approvals', label: t('approvals.title') }}
    >
      {(request, back) =>
        request ? <RequestRecord request={request} back={back} /> : <NewRequest back={back} />
      }
    </OpenRecord>
  );
}

function RequestRecord({ request: r, back }: { request: ApprovalRequestDetail; back: ListLink }) {
  const { t } = useTranslation();
  return (
    <RecordPage
      resource="approvals"
      queryKey={keys.approvals}
      row={r}
      back={back}
      title={r.title}
      mark={<ApprovalStatusChip status={r.status} />}
      subtitle={r.typeName}
      actions={r.canCancel && <CancelRequest request={r} />}
      aside={
        <>
          <AsideCard title={t('approvals.request')}>
            <Facts
              facts={[
                [t('approvals.requester'), r.requester?.name ?? t('approvals.gone')],
                [t('approvals.amount'), r.amount !== null && <Amount of={r} />],
                [t('approvals.asked'), instantDate(r.createdAt)],
                [t('approvals.closed'), r.closedAt && instantDate(r.closedAt)],
              ]}
            />
            {r.page && (
              <Link to={r.page} className="font-semibold text-brand">
                {t('approvals.record')}
              </Link>
            )}
          </AsideCard>
          {/* rawasi:feature attachments */}
          <AsideCard>
            <Attachments entityType="approvals" entityId={r.id} />
          </AsideCard>
          {/* rawasi:end attachments */}
        </>
      }
    >
      {r.details && (
        <Card aria-label={t('approvals.form.details')} className="p-4 sm:p-5">
          <p dir="auto" className="break-words whitespace-pre-wrap">
            {r.details}
          </p>
        </Card>
      )}
      {r.canDecide && <DecideCard request={r} />}
      <PathCard steps={r.steps} />
    </RecordPage>
  );
}

interface Values {
  typeId: string;
  title: string;
  details: string;
  amount: string;
}

function NewRequest({ back }: { back: ListLink }) {
  const { t } = useTranslation();
  const types = useQuery({
    queryKey: [...keys.approvalTypes, 'active'],
    queryFn: () => api.approvals.types.list({ active: true, limit: 100 }),
  });
  const all = types.data?.data ?? [];
  const form = useRecord<Values, CreateApprovalRequest, ApprovalRequestDetail>({
    row: undefined,
    start: () => ({ typeId: '', title: '', details: '', amount: '' }),
    check: (v) => {
      const errors: Checked<Values, never>['errors'] = {};
      const asksAmount = all.find((x) => x.id === v.typeId)?.asksAmount ?? false;
      const amount = asksAmount ? parseSar(v.amount) : null;
      if (!v.typeId) errors.typeId = 'common.required';
      if (!v.title.trim()) errors.title = 'common.required';
      if (asksAmount && !amount)
        errors.amount = v.amount.trim() ? 'common.invalidAmount' : 'common.required';
      if (Object.keys(errors).length > 0) return { body: null, errors };
      return {
        body: {
          typeId: v.typeId,
          title: v.title.trim(),
          details: v.details.trim() || null,
          amount,
        },
        errors,
      };
    },
    create: api.approvals.create,
    queryKey: keys.approvals,
    saved: () => t('approvals.form.sent'),
  });
  const type = all.find((x) => x.id === form.values.typeId);
  return (
    <RecordPage
      resource="approvals"
      queryKey={keys.approvals}
      row={undefined}
      form={form}
      back={back}
      title={t('approvals.add')}
      submit={t('approvals.form.submit')}
      aside={
        type && (
          <AsideCard title={t('approvals.form.path')}>
            <ol className="flex list-decimal flex-col gap-1.5 ps-5 text-sm">
              {type.steps.map((s, i) => (
                <li key={i}>
                  <span className="font-medium">{s.name}</span>
                  <span className="block text-muted">
                    {s.approvers.map((a) => a.name ?? t('approvals.types.unknown')).join('، ')}
                  </span>
                </li>
              ))}
            </ol>
          </AsideCard>
        )
      }
    >
      {types.isPending ? (
        <Card>
          <Skeleton rows={4} />
        </Card>
      ) : types.isError ? (
        <Card>
          <ErrorState error={types.error} onRetry={() => void types.refetch()} />
        </Card>
      ) : all.length === 0 ? (
        <Card>
          <EmptyState icon="steps">{t('approvals.form.noTypes')}</EmptyState>
        </Card>
      ) : (
        <FormSection>
          <ChoiceField
            form={form}
            name="typeId"
            label={t('approvals.form.type')}
            hint={type?.description ?? undefined}
            empty={t('common.pick')}
            options={all.map((x) => ({ value: x.id, label: x.name }))}
          />
          <TextField
            form={form}
            name="title"
            label={t('approvals.form.title')}
            hint={t('approvals.form.titleHint')}
            maxLength={200}
          />
          {type?.asksAmount && (
            <MoneyField form={form} name="amount" label={t('approvals.amount')} />
          )}
          <TextField
            form={form}
            name="details"
            wide
            rows={5}
            optional
            label={t('approvals.form.details')}
            maxLength={5000}
          />
        </FormSection>
      )}
    </RecordPage>
  );
}
