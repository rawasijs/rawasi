import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { instantDate, invoiceStatusTone, zatcaTone } from '@starter/shared';
import {
  Button,
  Card,
  Chip,
  Divider,
  ErrorState,
  FormError,
  Money,
  ScrollScreen,
  Section,
  Sheet,
  Skeleton,
  Text,
  TextField,
} from '@/components/common';
import { useTaxInvoiceData } from '@/hooks/useTaxInvoicesData';
import { space } from '@/theme';

/** One invoice or credit note: the buyer, its lines, its totals, where it is with ZATCA. */
export default function InvoiceScreen() {
  const { t } = useTranslation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const d = useTaxInvoiceData(id);
  const invoice = d.invoice;
  const number = invoice?.number ?? t('invoicing.draftNumber');
  const [sending, setSending] = useState(false);
  const [email, setEmail] = useState('');
  const openSend = () => {
    setEmail(invoice?.buyer?.email ?? '');
    setSending(true);
  };

  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: invoice ? number : '' }} />
      {d.error ? (
        <ErrorState message={d.error} onRetry={() => void d.retry()} />
      ) : !invoice ? (
        <Skeleton rows={4} />
      ) : (
        <>
          <Card style={styles.card}>
            <View style={styles.row}>
              <Text weight="semibold" display accessibilityRole="header" style={styles.flex}>
                {t(`invoicing.kinds.${invoice.kind}`)} {invoice.number ?? ''}
              </Text>
              <Chip
                tone={invoiceStatusTone(invoice.status)}
                label={t(`invoicing.statuses.${invoice.status}`)}
              />
            </View>
            <Text color="muted" start>
              {t(`invoicing.types.${invoice.type}`)}
              {invoice.issuedAt ? ` · ${instantDate(invoice.issuedAt)}` : ''}
            </Text>
            {invoice.status === 'issued' ? (
              <View style={styles.row}>
                <Text color="muted">{t('invoicing.zatca')}</Text>
                <Chip
                  tone={zatcaTone[invoice.zatca.status]}
                  label={t(`invoicing.zatcaStatuses.${invoice.zatca.status}`)}
                />
              </View>
            ) : null}
          </Card>

          <Section title={t('invoicing.buyer')}>
            <Card style={styles.card}>
              <Text weight="medium" start>
                {invoice.buyer?.name ?? t('invoicing.noBuyer')}
              </Text>
              {invoice.buyer?.vatNumber ? (
                <Text variant="small" color="muted" start>
                  {t('invoicing.view.vatNumber')}: {invoice.buyer.vatNumber}
                </Text>
              ) : null}
            </Card>
          </Section>

          <Section title={t('invoicing.form.lines')}>
            <Card style={styles.card}>
              {invoice.lines.map((line, i) => (
                <View key={i} style={styles.gap}>
                  {i > 0 && <Divider />}
                  <View style={styles.row}>
                    <Text style={styles.flex} start>
                      {line.name}
                    </Text>
                    <Money halalas={line.net} />
                  </View>
                  <Text variant="caption" color="faint" start>
                    {line.quantity} × {t(`invoicing.form.categories.${line.vatCategory}`)}
                  </Text>
                </View>
              ))}
              <Divider />
              <View style={styles.row}>
                <Text color="muted" style={styles.flex}>
                  {t('invoicing.view.net')}
                </Text>
                <Money halalas={invoice.net} />
              </View>
              <View style={styles.row}>
                <Text color="muted" style={styles.flex}>
                  {t('invoicing.view.vat')}
                </Text>
                <Money halalas={invoice.vatTotal} />
              </View>
              <View style={styles.row}>
                <Text weight="semibold" style={styles.flex}>
                  {t('invoicing.view.grandTotal')}
                </Text>
                <Money halalas={invoice.grandTotal} weight="semibold" />
              </View>
            </Card>
          </Section>

          <FormError message={d.failure} />
          {d.mayIssue ? (
            <Button
              title={t('invoicing.view.issue')}
              onPress={d.issue}
              loading={d.busy === 'issue'}
            />
          ) : null}
          {d.mayShare ? (
            <Button
              title={t('invoicing.view.pdf')}
              icon="page"
              onPress={() => void d.pdf()}
              loading={d.busy === 'pdf'}
            />
          ) : null}
          {d.maySend ? (
            <Button
              title={t('invoicing.view.send')}
              icon="mail"
              variant="secondary"
              onPress={openSend}
            />
          ) : null}
          {invoice.status === 'draft' ? (
            <Text variant="small" color="faint" center>
              {t('mobile.invoicing.editOnWeb')}
            </Text>
          ) : null}
          <Sheet
            visible={sending}
            title={t('invoicing.view.sendTitle', { number })}
            onClose={() => setSending(false)}
          >
            <View style={styles.card}>
              <TextField
                label={t('invoicing.form.email')}
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
              />
              <Button
                title={t('invoicing.view.sendConfirm')}
                loading={d.busy === 'send'}
                disabled={!email.trim()}
                onPress={() =>
                  void d.send(email).then((ok) => {
                    if (ok) setSending(false);
                  })
                }
              />
            </View>
          </Sheet>
        </>
      )}
    </ScrollScreen>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  flex: { flex: 1, minWidth: 0 },
  gap: { gap: space.xs },
});
