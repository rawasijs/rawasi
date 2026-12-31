import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { today } from '@starter/shared';
import {
  Button,
  DateField,
  FormError,
  MoneyField,
  ScrollScreen,
  TextField,
} from '@/components/common';
import { useNewPaymentLinkData } from '@/hooks/usePaymentLinksData';

/** A new link: made here, then sent from its own screen. */
export default function NewPaymentLinkScreen() {
  const { t } = useTranslation();
  const f = useNewPaymentLinkData();
  const optional = (label: string) => `${label} ${t('common.optional')}`;
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('paymentLinks.add') }} />
      <TextField
        label={t('paymentLinks.form.payerName')}
        error={f.errorOf('payerName')}
        value={f.values.payerName}
        onChangeText={(v) => f.set('payerName', v)}
        maxLength={200}
      />
      <MoneyField
        label={t('paymentLinks.amount')}
        hint={t('paymentLinks.form.amountHint')}
        error={f.errorOf('amount')}
        value={f.values.amount}
        onChangeText={(v) => f.set('amount', v)}
      />
      <TextField
        label={t('paymentLinks.form.description')}
        hint={t('paymentLinks.form.descriptionHint')}
        error={f.errorOf('description')}
        value={f.values.description}
        onChangeText={(v) => f.set('description', v)}
        maxLength={200}
      />
      <TextField
        label={optional(t('paymentLinks.form.payerPhone'))}
        error={f.errorOf('payerPhone')}
        value={f.values.payerPhone}
        onChangeText={(v) => f.set('payerPhone', v)}
        keyboardType="phone-pad"
        placeholder="05XXXXXXXX"
      />
      <TextField
        label={optional(t('paymentLinks.form.payerEmail'))}
        hint={t('paymentLinks.form.payerEmailHint')}
        error={f.errorOf('payerEmail')}
        value={f.values.payerEmail}
        onChangeText={(v) => f.set('payerEmail', v)}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        maxLength={200}
      />
      <DateField
        label={optional(t('paymentLinks.form.payBy'))}
        hint={t('paymentLinks.form.payByHint')}
        error={f.errorOf('payBy')}
        value={f.values.payBy}
        onChange={(v) => f.set('payBy', v)}
        min={today()}
      />
      <FormError message={f.failure} />
      <Button
        title={t('paymentLinks.form.submit')}
        onPress={() => void f.save()}
        loading={f.busy}
      />
    </ScrollScreen>
  );
}
