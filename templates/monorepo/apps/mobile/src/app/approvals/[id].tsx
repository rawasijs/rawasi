import { StyleSheet } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { approvalTone, instantDate } from '@starter/shared';
import {
  Button,
  Card,
  Chip,
  ErrorState,
  Facts,
  FormError,
  Money,
  ScrollScreen,
  Section,
  Skeleton,
  Text,
  TextField,
} from '@/components/common';
import { ApprovalPath } from '@/components/features/approvals/ApprovalPath';
import { useApprovalData } from '@/hooks/useApprovalsData';
import { space } from '@/theme';

/** One request: what is asked, my decision when it waits for me, and its path. */
export default function ApprovalScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useApprovalData(id);
  const r = d.request;
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: r?.typeName ?? '' }} />
      {!r ? (
        d.error ? (
          <ErrorState message={d.error} onRetry={() => void d.retry()} />
        ) : (
          <Skeleton rows={4} />
        )
      ) : (
        <>
          <Card style={styles.card}>
            <Text variant="lead" weight="semibold" display accessibilityRole="header" start>
              {r.title}
            </Text>
            <Chip tone={approvalTone[r.status]} label={t(`approvals.statuses.${r.status}`)} />
            {r.details ? (
              <Text start selectable>
                {r.details}
              </Text>
            ) : null}
            <Facts
              facts={[
                [t('approvals.requester'), r.requester?.name ?? t('approvals.gone')],
                [t('approvals.amount'), r.amount !== null && <Money halalas={r.amount} />],
                [t('approvals.asked'), instantDate(r.createdAt)],
                [t('approvals.closed'), r.closedAt && instantDate(r.closedAt)],
              ]}
            />
          </Card>
          {r.canDecide ? (
            <Section title={t('approvals.decide.title')}>
              <Card style={styles.card}>
                <TextField
                  label={`${t('approvals.decide.comment')} ${t('common.optional')}`}
                  hint={t('approvals.decide.commentHint')}
                  error={d.commentError}
                  value={d.comment}
                  onChangeText={d.setComment}
                  maxLength={1000}
                  multiline
                />
                <Button
                  title={t('approvals.decide.approve')}
                  icon="check"
                  onPress={() => void d.decide('approve')}
                  loading={d.busy === 'approve'}
                  disabled={d.busy !== null}
                />
                <Button
                  title={t('approvals.decide.reject')}
                  variant="danger"
                  onPress={() => void d.decide('reject')}
                  loading={d.busy === 'reject'}
                  disabled={d.busy !== null}
                />
              </Card>
            </Section>
          ) : null}
          <FormError message={d.failure} />
          <Section title={t('approvals.path')}>
            <ApprovalPath steps={r.steps} />
          </Section>
          {r.canCancel ? (
            <Button
              title={t('approvals.cancel')}
              variant="secondary"
              onPress={d.cancel}
              loading={d.busy === 'cancel'}
            />
          ) : null}
        </>
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({ card: { gap: space.md } });
