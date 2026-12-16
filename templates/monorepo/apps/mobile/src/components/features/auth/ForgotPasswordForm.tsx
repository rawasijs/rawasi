import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, FormError, Segmented, Text, TextField } from '@/components/common';
import { useForgotPasswordData, type Via } from '@/hooks/useForgotPasswordData';
import { colors, space } from '@/theme';

/** A code by email or SMS, then the code and a new password. */
export function ForgotPasswordForm() {
  const { t } = useTranslation();
  const f = useForgotPasswordData();
  const options: { value: Via; label: string }[] = [
    { value: 'email', label: t('forgot.byEmail') },
    { value: 'mobile', label: t('forgot.byMobile') },
  ];

  return (
    <SafeAreaView style={styles.fill} edges={['bottom']}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <Card style={styles.card}>
            <View>
              <Text variant="title" display weight="bold" accessibilityRole="header">
                {t('forgot.title')}
              </Text>
              <Text color="muted">{t('forgot.subtitle')}</Text>
            </View>
            {!f.sent ? (
              <>
                <Segmented
                  label={t('forgot.via')}
                  options={options}
                  value={f.via}
                  onChange={f.setVia}
                />
                {f.via === 'email' ? (
                  <TextField
                    label={t('forgot.email')}
                    value={f.values.email}
                    onChangeText={f.set('email')}
                    error={f.errors.to}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="email"
                    textContentType="emailAddress"
                  />
                ) : (
                  <TextField
                    label={t('forgot.mobile')}
                    value={f.values.mobile}
                    onChangeText={f.set('mobile')}
                    error={f.errors.to}
                    keyboardType="phone-pad"
                    placeholder="05xxxxxxxx"
                    autoComplete="tel"
                    textContentType="telephoneNumber"
                  />
                )}
                <FormError message={f.failure} />
                <Button title={t('forgot.send')} onPress={() => void f.send()} loading={f.busy} />
              </>
            ) : (
              <>
                <Text color="brand">{t('forgot.sent')}</Text>
                <TextField
                  label={t('forgot.code')}
                  value={f.values.code}
                  onChangeText={f.set('code')}
                  error={f.errors.code}
                  keyboardType="number-pad"
                  autoComplete="one-time-code"
                  textContentType="oneTimeCode"
                />
                <TextField
                  label={t('forgot.password')}
                  value={f.values.password}
                  onChangeText={f.set('password')}
                  error={f.errors.password}
                  hint={t('forgot.passwordHint')}
                  secureTextEntry
                  autoCapitalize="none"
                  autoComplete="new-password"
                  textContentType="newPassword"
                />
                <FormError message={f.failure} />
                <Button
                  title={t('forgot.submit')}
                  onPress={() => void f.reset()}
                  loading={f.busy}
                />
                <Button
                  title={t('forgot.resend')}
                  variant="secondary"
                  disabled={!f.canResend}
                  onPress={() => void f.resend()}
                />
                {!f.canResend && (
                  <Text variant="small" color="faint">
                    {t('forgot.resendSoon')}
                  </Text>
                )}
              </>
            )}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  page: { padding: space.xl, gap: space.lg },
  card: { gap: space.lg },
});
