import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  civilDate,
  instantDate,
  mobile,
  paymentLinkState,
  paymentLinkTone,
  refundTone,
} from '@starter/shared';
import {
  Button,
  Card,
  Chip,
  Divider,
  ErrorState,
  Facts,
  FormError,
  Money,
  ScrollScreen,
  Section,
  Sheet,
  Skeleton,
  Text,
  TextField,
} from '@/components/common';
import { usePaymentLinkData } from '@/hooks/usePaymentLinksData';
import { space } from '@/theme';

/** One link: sent to its payer from here, and how it stands. */
export default function PaymentLinkScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = usePaymentLinkData(id);
  const l = d.link;
  const [marking, setMarking] = useState(false);
  const [note, setNote] = useState('');
  if (!l)
    return (
      <ScrollScreen>
        <Stack.Screen options={{ title: '' }} />
        {d.error ? (
          <ErrorState message={d.error} onRetry={() => void d.retry()} />
        ) : (
          <Skeleton rows={4} />
        )}
      </ScrollScreen>
    );
  const state = paymentLinkState(l);
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: l.reference }} />
      <Card style={styles.card}>
        <View style={styles.row}>
          <Text variant="lead" weight="semibold" display style={styles.flex} start>
            {l.payerName}
          </Text>
          <Chip tone={paymentLinkTone[state]} label={t(`paymentLinks.statuses.${state}`)} />
        </View>
        <Money halalas={l.amount} variant="large" weight="bold" display />
        <Text color="muted" start>
          {l.description}
        </Text>
      </Card>
      {d.mayShare ? (
        <View style={styles.card}>
          <Button
            title={t('paymentLinks.share.whatsapp')}
            icon="whatsapp"
            onPress={() => void d.whatsapp()}
          />
          <Button
            title={t('mobile.paymentLinks.share')}
            icon="external"
            variant="secondary"
            onPress={() => void d.share()}
          />
          {d.mayText ? (
            <Button
              title={t('paymentLinks.share.sms')}
              icon="message"
              variant="secondary"
              onPress={() => void d.send('sms')}
              loading={d.busy === 'sms'}
            />
          ) : null}
          {d.mayEmail ? (
            <Button
              title={t('paymentLinks.share.email')}
              icon="mail"
              variant="secondary"
              onPress={() => void d.send('email')}
              loading={d.busy === 'email'}
            />
          ) : null}
        </View>
      ) : null}
      <FormError message={d.failure} />
      <Section title={t('paymentLinks.payment.title')}>
        <Card>
          <Facts
            facts={[
              [t('paymentLinks.form.payerPhone'), l.payerPhone && mobile(l.payerPhone)],
              [t('paymentLinks.form.payerEmail'), l.payerEmail],
              [t('paymentLinks.form.payBy'), l.payBy && civilDate(l.payBy)],
              [t('paymentLinks.asked'), instantDate(l.createdAt)],
              [t('paymentLinks.payment.by'), l.createdBy?.name],
              [t('paymentLinks.payment.at'), l.paidAt && instantDate(l.paidAt)],
              [
                t('paymentLinks.payment.via'),
                l.paidVia === 'manual' ? t('paymentLinks.payment.manual') : null,
              ],
              [t('paymentLinks.payment.note'), l.paidNote],
            ]}
          />
        </Card>
      </Section>
      {l.refunds.length > 0 ? (
        <Section title={t('paymentLinks.refund.title')}>
          <Card style={styles.card}>
            {l.refunds.map((r, i) => (
              <View key={r.id} style={styles.refund}>
                {i > 0 && <Divider />}
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <Money halalas={r.amount} />
                  </View>
                  <Chip
                    tone={refundTone[r.status]}
                    label={t(`paymentLinks.refund.statuses.${r.status}`)}
                  />
                </View>
                <Text variant="small" color="muted" start>
                  {r.reason}
                </Text>
              </View>
            ))}
          </Card>
        </Section>
      ) : null}
      {d.mayCheck ? (
        <View style={styles.card}>
          <Text variant="small" color="muted">
            {t('paymentLinks.waiting')}
          </Text>
          <Button
            title={t('paymentLinks.check')}
            variant="secondary"
            onPress={() => void d.check()}
            loading={d.busy === 'check'}
          />
        </View>
      ) : null}
      {d.mayUpdate ? (
        <View style={styles.card}>
          <Button
            title={t('paymentLinks.markPaid')}
            variant="secondary"
            onPress={() => setMarking(true)}
          />
          <Button
            title={t('paymentLinks.cancel')}
            variant="danger"
            onPress={d.cancel}
            loading={d.busy === 'cancel'}
          />
        </View>
      ) : null}
      {l.refundable > 0 ? (
        <Text variant="small" color="faint" center>
          {t('mobile.paymentLinks.refundOnWeb')}
        </Text>
      ) : null}
      <Sheet
        visible={marking}
        title={t('paymentLinks.markPaidTitle')}
        onClose={() => setMarking(false)}
      >
        <View style={styles.card}>
          <Text color="muted">{t('paymentLinks.markPaidText')}</Text>
          <TextField
            label={t('paymentLinks.markPaidNote')}
            placeholder={t('paymentLinks.markPaidPlaceholder')}
            value={note}
            onChangeText={setNote}
            maxLength={500}
          />
          <FormError message={d.failure} />
          <Button
            title={t('paymentLinks.markPaidSubmit')}
            loading={d.busy === 'paid'}
            disabled={!note.trim()}
            onPress={() =>
              void d.markPaid(note).then((done) => {
                if (done) setMarking(false);
              })
            }
          />
        </View>
      </Sheet>
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  refund: { gap: space.xs },
});
