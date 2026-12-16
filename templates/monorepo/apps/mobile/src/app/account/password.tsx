import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Button, FormError, ScrollScreen, TextField } from '@/components/common';
import { useChangePasswordData } from '@/hooks/useChangePasswordData';

export default function PasswordScreen() {
  const { t } = useTranslation();
  const f = useChangePasswordData();
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('account.password.title') }} />
      <TextField
        label={t('account.password.current')}
        value={f.values.currentPassword}
        onChangeText={f.set('currentPassword')}
        error={f.errors.currentPassword}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="current-password"
        textContentType="password"
      />
      <TextField
        label={t('account.password.new')}
        value={f.values.newPassword}
        onChangeText={f.set('newPassword')}
        error={f.errors.newPassword}
        hint={t('account.password.hint')}
        secureTextEntry
        autoCapitalize="none"
        autoComplete="new-password"
        textContentType="newPassword"
        onSubmitEditing={() => void f.save()}
      />
      <FormError message={f.failure} />
      <Button title={t('account.password.submit')} onPress={() => void f.save()} loading={f.busy} />
    </ScrollScreen>
  );
}
