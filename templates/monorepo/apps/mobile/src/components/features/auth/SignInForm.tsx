import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, FormError, IconButton, Text, TextField } from '@/components/common';
import { useSignInData } from '@/hooks/useSignInData';
import { colors, space } from '@/theme';
import { Brand } from './Brand';

/** Sign in with the email and password an administrator gave, then the code if it is on. */
export function SignInForm() {
  const { t } = useTranslation();
  const { values, set, step, back, forgot, errors, failure, busy, submit } = useSignInData();
  const [shown, setShown] = useState(false);

  return (
    <SafeAreaView style={styles.fill}>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <Brand />
          <Text variant="lead" color="muted">
            {t('auth.headline')}
          </Text>
          {step === 'code' ? (
            <Card style={styles.card}>
              <View>
                <Text variant="title" display weight="bold" accessibilityRole="header">
                  {t('auth.codeTitle')}
                </Text>
                <Text color="muted">{t('auth.codeSubtitle')}</Text>
              </View>
              <TextField
                label={t('auth.code')}
                value={values.code}
                onChangeText={set('code')}
                error={errors.code}
                hint={t('auth.codeHint')}
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="one-time-code"
                textContentType="oneTimeCode"
                onSubmitEditing={() => void submit()}
              />
              <FormError message={failure} />
              <Button title={t('auth.verify')} onPress={() => void submit()} loading={busy} />
              <Button title={t('auth.back')} variant="secondary" onPress={back} />
            </Card>
          ) : (
            <Card style={styles.card}>
              <View>
                <Text variant="title" display weight="bold" accessibilityRole="header">
                  {t('auth.title')}
                </Text>
                <Text color="muted">{t('auth.subtitle')}</Text>
              </View>
              <TextField
                label={t('auth.email')}
                value={values.email}
                onChangeText={set('email')}
                error={errors.email}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
              />
              <TextField
                label={t('auth.password')}
                value={values.password}
                onChangeText={set('password')}
                error={errors.password}
                secureTextEntry={!shown}
                autoCapitalize="none"
                autoComplete="current-password"
                textContentType="password"
                onSubmitEditing={() => void submit()}
                trailing={
                  <IconButton
                    icon="eye"
                    label={t(shown ? 'auth.hidePassword' : 'auth.showPassword')}
                    onPress={() => setShown(!shown)}
                    color="muted"
                  />
                }
              />
              <Button title={t('auth.forgot')} variant="ghost" onPress={forgot} />
              <FormError message={failure} />
              <Button title={t('auth.submit')} onPress={() => void submit()} loading={busy} />
              <Text variant="small" color="faint">
                {t('auth.note')}
              </Text>
            </Card>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.ground },
  page: { padding: space.xl, gap: space.lg, paddingTop: space.xxl },
  card: { gap: space.lg },
});
