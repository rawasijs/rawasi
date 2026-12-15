import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, FormError, IconButton, Text, TextField } from '@/components/common';
import { useSignInData } from '@/hooks/useSignInData';
import { colors, space } from '@/theme';
import { Brand } from './Brand';

/** Sign in with the email and password an administrator gave. */
export function SignInForm() {
  const { t } = useTranslation();
  const { values, set, errors, failure, busy, submit } = useSignInData();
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
            <FormError message={failure} />
            <Button title={t('auth.submit')} onPress={() => void submit()} loading={busy} />
            <Text variant="small" color="faint">
              {t('auth.note')}
            </Text>
          </Card>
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
