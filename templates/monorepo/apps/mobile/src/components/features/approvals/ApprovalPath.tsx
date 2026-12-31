import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ApprovalRequestDetail } from '@starter/api-types';
import { ago, approvalStepTone } from '@starter/shared';
import { Card, Chip, Divider, Text } from '@/components/common';
import { colors, radii, space } from '@/theme';

/** The steps a request goes through: who decides on each, and what they said. */
export function ApprovalPath({ steps }: { steps: ApprovalRequestDetail['steps'] }) {
  const { t } = useTranslation();
  return (
    <Card style={styles.card}>
      {steps.map((s, i) => (
        <View key={i} style={styles.step}>
          {i > 0 && <Divider />}
          <View style={styles.head}>
            <Text weight="semibold" style={styles.flex} start>
              {i + 1}. {s.name}
            </Text>
            <Chip tone={approvalStepTone[s.state]} label={t(`approvals.states.${s.state}`)} />
          </View>
          <Text variant="small" color="muted" start>
            {s.approvers.map((a) => a.name ?? t('approvals.types.unknown')).join('، ')}
            {s.approvers.length + s.required > 2
              ? ` · ${t('approvals.required', { count: s.required })}`
              : ''}
          </Text>
          {s.decisions.map((d, n) => (
            <View key={n} style={styles.said}>
              <Text variant="small" start>
                <Text variant="small" weight="semibold">
                  {d.by?.name ?? t('approvals.gone')}
                </Text>{' '}
                <Text variant="small" color={d.decision === 'reject' ? 'danger' : 'brand'}>
                  {t(`approvals.said.${d.decision}`)}
                </Text>
                {d.onBehalfOf ? ` ${t('approvals.inPlaceOf', { name: d.onBehalfOf.name })}` : ''}
              </Text>
              {d.comment ? (
                <Text variant="small" start>
                  {d.comment}
                </Text>
              ) : null}
              <Text variant="caption" color="faint" start>
                {ago(d.at)}
              </Text>
            </View>
          ))}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  step: { gap: space.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  said: { backgroundColor: colors.sunken, borderRadius: radii.md, padding: space.md, gap: 2 },
});
