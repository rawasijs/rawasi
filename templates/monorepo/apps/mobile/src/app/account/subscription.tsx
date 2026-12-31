import { StyleSheet, View } from 'react-native';
import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { civilDate, money, planName, subscriptionTone } from '@starter/shared';
import {
  Button,
  Card,
  Chip,
  ErrorState,
  FormError,
  Icon,
  ScrollScreen,
  Segmented,
  Skeleton,
  Text,
} from '@/components/common';
import { useSubscriptionData } from '@/hooks/useSubscriptionData';
import { colors, radii, space } from '@/theme';

/** My subscription: its plan and state, the invoice to pay, the plans to choose from. */
export default function SubscriptionScreen() {
  const { t } = useTranslation();
  const s = useSubscriptionData();
  const current = s.current;
  const open = s.mine?.openInvoice ?? null;

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('subscription.title') }} />
      {s.status === 'loading' ? (
        <Skeleton rows={4} />
      ) : s.status === 'error' ? (
        <ErrorState message={s.error ?? t('errors.load')} onRetry={() => void s.retry()} />
      ) : (
        <>
          <FormError message={s.failure} />
          {current && s.mine ? (
            <Card style={styles.card}>
              <View style={styles.row}>
                <Text weight="semibold" display accessibilityRole="header" style={styles.flex}>
                  {s.mine.plan ? planName(s.mine.plan) : current.plan}
                </Text>
                <Chip
                  tone={subscriptionTone(current.status)}
                  label={t(`subscription.status.${current.status}`)}
                />
              </View>
              <Text color="muted">
                {t(`subscription.interval.${current.interval}`)}
                {s.next
                  ? ` · ${t(`subscription.next.${s.next.kind}`, { date: civilDate(s.next.date) })}`
                  : ''}
              </Text>
              {open && s.mayChange ? (
                <View style={styles.due}>
                  <Text weight="semibold" color="amber">
                    {t('subscription.openInvoice', { amount: money(open.total) })}
                  </Text>
                  <Button
                    title={t('subscription.pay')}
                    onPress={() => s.pay(open.id)}
                    loading={s.busy === 'pay'}
                  />
                </View>
              ) : null}
              <View style={styles.row}>
                <Icon name="card" color="muted" />
                <Text color="muted" style={styles.flex}>
                  {current.card
                    ? t('subscription.card', {
                        brand: current.card.brand ?? '',
                        last4: current.card.last4 ?? '',
                      })
                    : t('subscription.noCard')}
                </Text>
              </View>
              {s.mayChange ? (
                <View style={styles.actions}>
                  {current.cancelAtPeriodEnd ? (
                    <Button
                      title={t('subscription.resume')}
                      variant="secondary"
                      onPress={s.resume}
                      loading={s.busy === 'resume'}
                    />
                  ) : (
                    <Button
                      title={t('subscription.cancel')}
                      variant="secondary"
                      onPress={s.cancel}
                      loading={s.busy === 'cancel'}
                    />
                  )}
                  {current.card ? (
                    <Button
                      title={t('subscription.forgetCard')}
                      variant="ghost"
                      onPress={s.forgetCard}
                      loading={s.busy === 'card'}
                    />
                  ) : null}
                </View>
              ) : null}
            </Card>
          ) : (
            <Card style={styles.card}>
              <Text color="muted">{t('subscription.none')}</Text>
            </Card>
          )}
          <Segmented
            label={t('subscription.plans')}
            options={[
              { value: 'month', label: t('subscription.interval.month') },
              { value: 'year', label: t('subscription.interval.year') },
            ]}
            value={s.interval}
            onChange={s.chooseInterval}
          />
          {s.plans.map((plan) => {
            const price = s.priceOf(plan);
            const isCurrent = current?.plan === plan.key && current.interval === s.interval;
            const mayChoose =
              s.mayChange && price !== undefined && !isCurrent && current?.status !== 'incomplete';
            return (
              <Card key={plan.key} style={[styles.card, isCurrent && styles.chosen]}>
                <View style={styles.row}>
                  <Text weight="semibold" display style={styles.flex}>
                    {planName(plan)}
                  </Text>
                  {isCurrent ? <Chip tone="brand" label={t('subscription.current')} /> : null}
                </View>
                {price === undefined ? (
                  <Text color="muted">—</Text>
                ) : (
                  <View>
                    <Text variant="lead" weight="semibold" numeric>
                      {t(`subscription.per.${s.interval}`, { amount: money(price) })}
                    </Text>
                    <Text variant="caption" color="faint">
                      {t('subscription.vatIncluded')}
                    </Text>
                  </View>
                )}
                {plan.trialDays > 0 && !s.mine?.subscription ? (
                  <Text variant="small" color="muted">
                    {t('subscription.trialDays', { count: plan.trialDays })}
                  </Text>
                ) : null}
                {mayChoose ? (
                  <Button
                    title={current ? t('subscription.switchTo') : t('subscription.choose')}
                    variant={current ? 'secondary' : 'primary'}
                    onPress={() => s.choose(plan)}
                    loading={s.busy === plan.key}
                  />
                ) : null}
              </Card>
            );
          })}
        </>
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  chosen: { borderColor: colors.brand },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  flex: { flex: 1, minWidth: 0 },
  due: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radii.md,
    backgroundColor: colors.amberSoft,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
});
