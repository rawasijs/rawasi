import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ApprovalType, CreateApprovalType } from '@starter/api-types';
import { api } from '@/api/client';
import { keys } from '@/api/keys';
import { ChoiceField, SwitchField, TextField } from '@/components/records/fields';
import {
  AboutCard,
  FormSection,
  OpenRecord,
  RecordPage,
  type ListLink,
} from '@/components/records/RecordPage';
import { useRecord } from '@/components/records/useRecord';
import { StepsEditor } from './StepsEditor';
import { typeCheck, typeStart } from './type';

/** A kind of request: its name, what is written in it, and who agrees step by step. */
export function ApprovalTypePage() {
  const { t } = useTranslation();
  return (
    <OpenRecord
      queryKey={keys.approvalTypes}
      read={api.approvals.types.get}
      back={{ to: '/approvals/types', label: t('approvals.types.title') }}
    >
      {(type, back) => <TypeRecord type={type} back={back} />}
    </OpenRecord>
  );
}

function TypeRecord({ type, back }: { type: ApprovalType | undefined; back: ListLink }) {
  const { t } = useTranslation();
  const kinds = useQuery({
    queryKey: [...keys.approvalTypes, 'kinds'],
    queryFn: () => api.approvals.kinds(),
  });
  const form = useRecord({
    row: type,
    start: typeStart,
    check: typeCheck,
    create: api.approvals.types.create,
    // What it is for is chosen once.
    update: (id, { kind: _, ...body }: CreateApprovalType) => api.approvals.types.update(id, body),
    queryKey: keys.approvalTypes,
  });
  const all = kinds.data ?? [];
  const kind = all.find((k) => k.kind === form.values.kind);
  return (
    <RecordPage
      resource="approval-types"
      queryKey={keys.approvalTypes}
      row={type}
      form={form}
      back={back}
      title={type?.name ?? t('approvals.types.add')}
      submit={t('approvals.types.add')}
      remove={
        type && {
          run: () => api.approvals.types.remove(type.id),
          title: t('records.removeTitle', { name: type.name }),
          text: t('approvals.types.removeText'),
        }
      }
      aside={type && <AboutCard row={type} facts={[[t('approvals.types.kind'), kind?.label]]} />}
    >
      <FormSection title={t('records.details')}>
        <TextField
          form={form}
          name="name"
          label={t('approvals.types.name')}
          placeholder={t('approvals.types.namePlaceholder')}
          maxLength={100}
        />
        {!type && all.length > 0 && (
          <ChoiceField
            form={{
              ...form,
              set: (field, value) => {
                form.set(field, value);
                // A module's own records have an amount or do not.
                if (field === 'kind')
                  form.set('asksAmount', all.find((k) => k.kind === value)?.hasAmount ?? false);
              },
            }}
            name="kind"
            label={t('approvals.types.kind')}
            empty={t('approvals.types.byPeople')}
            options={all.map((k) => ({ value: k.kind, label: k.label }))}
          />
        )}
        <TextField
          form={form}
          name="description"
          wide
          rows={2}
          optional
          label={t('approvals.types.description')}
          hint={t('approvals.types.descriptionHint')}
          maxLength={500}
        />
        {!form.values.kind && (
          <SwitchField
            form={form}
            name="asksAmount"
            label={t('approvals.types.asksAmount')}
            hint={t('approvals.types.asksAmountHint')}
          />
        )}
        <SwitchField
          form={form}
          name="isActive"
          label={t('approvals.types.active')}
          hint={t('approvals.types.activeHint')}
        />
      </FormSection>
      <StepsEditor
        steps={form.values.steps}
        asksAmount={form.values.asksAmount}
        error={form.error('steps')}
        onChange={(steps) => form.set('steps', steps)}
      />
    </RecordPage>
  );
}
