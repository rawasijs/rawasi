import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';
import {
  Button,
  FormError,
  LookupPicker,
  ScrollScreen,
  Text,
  TextField,
} from '@/components/common';
import { useInviteData } from '@/hooks/useInviteData';

export default function InviteScreen() {
  const { t } = useTranslation();
  const f = useInviteData();
  return (
    <ScrollScreen>
      <Stack.Screen options={{ title: t('invitations.form.title') }} />
      <Text color="muted">{t('invitations.form.text')}</Text>
      <TextField
        label={t('invitations.form.email')}
        value={f.email}
        onChangeText={f.setEmail}
        error={f.error}
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
      />
      <LookupPicker
        label={t('invitations.form.role')}
        placeholder={t('members.defaultRole')}
        searchPlaceholder={t('members.roleSearch')}
        value={f.role}
        onChange={f.setRole}
        load={f.loadRoles}
        toOption={f.toRoleOption}
      />
      <FormError message={f.failure} />
      <Button title={t('invitations.form.submit')} onPress={() => void f.send()} loading={f.busy} />
    </ScrollScreen>
  );
}
