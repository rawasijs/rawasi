import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Button,
  ChoiceChips,
  EmptyState,
  ErrorState,
  FieldFrame,
  FormError,
  MoneyField,
  ScrollScreen,
  Skeleton,
  TextField,
} from '@/components/common';
import { useNewApprovalData } from '@/hooks/useApprovalsData';

/** Asking for something: its kind, a line that says it, and who it goes to first. */
export default function NewApprovalScreen() {
  const { t } = useTranslation();
  const f = useNewApprovalData();
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('approvals.add') }} />
      {!f.types ? (
        f.error ? (
          <ErrorState message={f.error} onRetry={() => void f.retry()} />
        ) : (
          <Skeleton rows={3} />
        )
      ) : f.types.length === 0 ? (
        <EmptyState title={t('approvals.form.noTypes')} />
      ) : (
        <>
          <FieldFrame
            label={t('approvals.form.type')}
            hint={f.type?.description ?? undefined}
            error={f.errorOf('typeId')}
          >
            <ChoiceChips
              value={f.values.typeId || null}
              onChange={(id) => f.set('typeId', id)}
              options={f.types.map((x) => ({ value: x.id, label: x.name }))}
            />
          </FieldFrame>
          <TextField
            label={t('approvals.form.title')}
            hint={t('approvals.form.titleHint')}
            error={f.errorOf('title')}
            value={f.values.title}
            onChangeText={(v) => f.set('title', v)}
            maxLength={200}
          />
          {f.type?.asksAmount ? (
            <MoneyField
              label={t('approvals.amount')}
              error={f.errorOf('amount')}
              value={f.values.amount}
              onChangeText={(v) => f.set('amount', v)}
            />
          ) : null}
          <TextField
            label={`${t('approvals.form.details')} ${t('common.optional')}`}
            error={f.errorOf('details')}
            value={f.values.details}
            onChangeText={(v) => f.set('details', v)}
            maxLength={5000}
            multiline
          />
          <FormError message={f.failure} />
          <Button
            title={t('approvals.form.submit')}
            onPress={() => void f.send()}
            loading={f.busy}
          />
        </>
      )}
    </ScrollScreen>
  );
}
